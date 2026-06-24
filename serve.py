#!/usr/bin/env python3
"""Local dev server with VPN health and Jenkins API proxies."""

import http.cookiejar
import http.server
import json
import os
import re
import socket
import socketserver
import urllib.error
import urllib.parse
import urllib.request
from base64 import b64encode

DEFAULT_PORT = 8080
MAX_PORT = 8090
UMS_HEALTH_URL = "http://ums.staging-we.com/ums/health"
JENKINS_JOB_TREE = (
    "jobs[name,color,url,buildable,"
    "lastBuild[number,result,timestamp,url],"
    "lastSuccessfulBuild[number,timestamp],"
    "lastFailedBuild[number,timestamp]]"
)
JENKINS_PARAMETER_TREE = (
    "actions[parameterDefinitions[name,type,description,defaultParameterValue[value],choices]],"
    "property[parameterDefinitions[name,type,description,defaultParameterValue[value],choices]]"
)
JENKINS_BUILD_TREE = (
    "number,building,result,timestamp,url,duration,estimatedDuration,fullDisplayName"
)
QUEUE_ID_PATTERN = re.compile(r"/queue/item/(\d+)")


def load_dotenv(path=".env"):
    if not os.path.exists(path):
        return

    with open(path, encoding="utf-8") as env_file:
        for line in env_file:
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, value = line.split("=", 1)
            os.environ.setdefault(key.strip(), value.strip())


load_dotenv()

JENKINS_BASE_URL = os.environ.get(
    "JENKINS_BASE_URL", "http://jenkins-master.staging-we.com"
).rstrip("/")
JENKINS_VIEW = os.environ.get("JENKINS_VIEW", "qa-automation-testing-suites")
JENKINS_USER = os.environ.get("JENKINS_USER", "")
JENKINS_TOKEN = os.environ.get("JENKINS_TOKEN", "")


def _build_jenkins_opener():
    cookie_jar = http.cookiejar.CookieJar()
    return urllib.request.build_opener(urllib.request.HTTPCookieProcessor(cookie_jar))


JENKINS_OPENER = _build_jenkins_opener()


def _jenkins_auth_header():
    if not (JENKINS_USER and JENKINS_TOKEN):
        return None
    credentials = f"{JENKINS_USER}:{JENKINS_TOKEN}".encode()
    encoded = b64encode(credentials).decode()
    return f"Basic {encoded}"


def classify_platform(name):
    lowered = name.lower()

    if (
        "saas" in lowered
        or "vylo" in lowered
        or "sanchar" in lowered
        or "internal-saas" in lowered
        or lowered.startswith("saas-")
    ):
        return "saas"

    if (
        "-mp-" in lowered
        or lowered.startswith("automation-mp")
        or lowered.startswith("be_stage")
        or "booktruck" in lowered
        or "jmeter" in lowered
        or "ppv2" in lowered
        or "payment" in lowered
        or lowered.startswith("automation-app")
        or lowered.startswith("automation-be")
        or lowered.startswith("automation-core")
        or lowered.startswith("automation-booktruck")
    ):
        return "marketplace"

    return "other"


class Handler(http.server.SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path == "/api/vpn-health":
            self._proxy_vpn_health()
            return

        queue_id = self._parse_jenkins_queue_route()
        if queue_id is not None:
            self._proxy_jenkins_queue(queue_id)
            return

        build_route = self._parse_jenkins_build_route()
        if build_route is not None:
            job_name, build_number = build_route
            self._proxy_jenkins_build_status(job_name, build_number)
            return

        job_name = self._parse_jenkins_job_route("/parameters")
        if job_name is not None:
            self._proxy_jenkins_job_parameters(job_name)
            return

        if self.path.split("?", 1)[0] == "/api/jenkins/jobs":
            self._proxy_jenkins_jobs()
            return

        super().do_GET()

    def do_POST(self):
        job_name = self._parse_jenkins_job_route("/build")
        if job_name is not None:
            self._proxy_jenkins_job_build(job_name)
            return

        self.send_response(404)
        self.end_headers()

    def _send_json(self, status, payload):
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        self.wfile.write(body)

    def _read_json_body(self):
        content_length = int(self.headers.get("Content-Length", 0))
        if content_length <= 0:
            return {}
        raw = self.rfile.read(content_length).decode("utf-8")
        return json.loads(raw) if raw else {}

    def _parse_jenkins_job_route(self, suffix):
        path = self.path.split("?", 1)[0]
        prefix = "/api/jenkins/jobs/"
        if not path.startswith(prefix) or not path.endswith(suffix):
            return None
        job_name = path[len(prefix) : -len(suffix)]
        return urllib.parse.unquote(job_name)

    def _parse_jenkins_queue_route(self):
        path = self.path.split("?", 1)[0]
        prefix = "/api/jenkins/queue/"
        if not path.startswith(prefix):
            return None
        queue_id = path[len(prefix) :]
        return queue_id if queue_id.isdigit() else None

    def _parse_jenkins_build_route(self):
        path = self.path.split("?", 1)[0]
        prefix = "/api/jenkins/jobs/"
        marker = "/builds/"
        if not path.startswith(prefix) or marker not in path:
            return None

        job_part, build_part = path[len(prefix) :].rsplit(marker, 1)
        if not build_part.isdigit():
            return None

        return urllib.parse.unquote(job_part), int(build_part)

    def _jenkins_opener_request(self, opener, api_path, method="GET", data=None, headers=None):
        url = f"{JENKINS_BASE_URL}/{api_path.lstrip('/')}"
        request = urllib.request.Request(url, data=data, method=method)

        auth_header = _jenkins_auth_header()
        if auth_header:
            request.add_header("Authorization", auth_header)

        for key, value in (headers or {}).items():
            request.add_header(key, value)

        return opener.open(request, timeout=20)

    def _jenkins_request(self, api_path, method="GET", data=None, headers=None):
        return self._jenkins_opener_request(
            JENKINS_OPENER, api_path, method=method, data=data, headers=headers
        )

    def _trigger_jenkins_build(self, job_name, build_values, has_parameters):
        cookie_jar = http.cookiejar.CookieJar()
        opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(cookie_jar))

        with self._jenkins_opener_request(opener, "crumbIssuer/api/json") as response:
            crumb = json.loads(response.read().decode("utf-8"))

        crumb_field = crumb["crumbRequestField"]
        crumb_value = crumb["crumb"]
        payload = dict(build_values)
        payload[crumb_field] = crumb_value

        headers = {
            "Content-Type": "application/x-www-form-urlencoded",
            crumb_field: crumb_value,
        }

        build_path = (
            f"job/{urllib.parse.quote(job_name)}/buildWithParameters"
            if has_parameters
            else f"job/{urllib.parse.quote(job_name)}/build"
        )
        body = urllib.parse.urlencode(payload).encode("utf-8")

        with self._jenkins_opener_request(
            opener, build_path, method="POST", data=body, headers=headers
        ) as response:
            location = response.headers.get("Location", "")
            match = QUEUE_ID_PATTERN.search(location)
            return int(match.group(1)) if match else None

    def _fetch_queue_item(self, queue_id):
        api_path = (
            f"queue/item/{queue_id}/api/json"
            "?tree=cancelled,why,executable[number,url]"
        )
        with self._jenkins_request(api_path) as response:
            payload = json.loads(response.read().decode("utf-8"))

        executable = payload.get("executable") or {}
        return {
            "queueId": int(queue_id),
            "why": payload.get("why"),
            "cancelled": payload.get("cancelled", False),
            "buildNumber": executable.get("number"),
        }

    def _parse_failure_from_console(self, console_text):
        lines = console_text.splitlines()
        skip_fragments = (
            "Google Chat Notification",
            "Sending email",
            "Email was triggered",
            "POST BUILD TASK",
            "END OF POST BUILD TASK",
            "ESCALATE FAILED POST BUILD TASK",
        )

        for line in reversed(lines):
            stripped = line.strip()
            if not stripped or stripped.startswith("Finished:"):
                continue
            if any(fragment in stripped for fragment in skip_fragments):
                continue
            if any(
                marker in stripped
                for marker in (
                    "ERROR",
                    "Failed",
                    "FAILED",
                    "FAILURE",
                    "Exception",
                    "error:",
                    "changed build result to FAILURE",
                    "Build Failed",
                )
            ):
                return stripped[:240]

        for line in reversed(lines):
            stripped = line.strip()
            if stripped and not stripped.startswith("Finished:"):
                return stripped[:240]

        return None

    def _fetch_failure_reason(self, job_name, build_number):
        api_path = f"job/{urllib.parse.quote(job_name)}/{build_number}/consoleText"
        try:
            with self._jenkins_request(api_path) as response:
                text = response.read().decode("utf-8", errors="ignore")
        except (urllib.error.HTTPError, OSError):
            return None

        tail = text[-12000:] if len(text) > 12000 else text
        return self._parse_failure_from_console(tail)

    def _fetch_build_activity(self, job_name, build_number):
        api_path = f"job/{urllib.parse.quote(job_name)}/{build_number}/consoleText"
        try:
            with self._jenkins_request(api_path) as response:
                text = response.read().decode("utf-8", errors="ignore")
        except (urllib.error.HTTPError, OSError):
            return None

        lines = text.splitlines()
        skip_fragments = (
            "Google Chat Notification",
            "Sending email",
            "Email was triggered",
        )

        for line in reversed(lines[-40:]):
            stripped = line.strip()
            if not stripped or stripped.startswith("Finished:"):
                continue
            if any(fragment in stripped for fragment in skip_fragments):
                continue
            return stripped[:180]

        return None

    def _fetch_build_status(self, job_name, build_number):
        api_path = (
            f"job/{urllib.parse.quote(job_name)}/{build_number}/api/json"
            f"?tree={urllib.parse.quote(JENKINS_BUILD_TREE)}"
        )
        with self._jenkins_request(api_path) as response:
            payload = json.loads(response.read().decode("utf-8"))

        building = payload.get("building", False)
        result = payload.get("result")
        duration = payload.get("duration") or 0
        estimated = payload.get("estimatedDuration") or 0
        failure_reason = None
        activity_line = None
        progress_percent = None

        if building:
            activity_line = self._fetch_build_activity(job_name, build_number)
            if estimated > 0:
                progress_percent = min(99, max(3, round(duration / estimated * 100)))

        if not building and result == "FAILURE":
            failure_reason = self._fetch_failure_reason(job_name, build_number)
            if not failure_reason:
                failure_reason = activity_line or self._fetch_build_activity(
                    job_name, build_number
                )

        if not building and estimated > 0 and duration > 0:
            progress_percent = 100

        return {
            "jobName": job_name,
            "number": payload.get("number", build_number),
            "building": building,
            "result": result,
            "timestamp": payload.get("timestamp"),
            "duration": duration,
            "estimatedDuration": estimated,
            "progressPercent": progress_percent,
            "activityLine": activity_line,
            "failureReason": failure_reason,
        }

    def _extract_parameters(self, payload):
        params = []
        seen = set()

        for source in payload.get("actions", []) + payload.get("property", []):
            if not source:
                continue
            for param in source.get("parameterDefinitions") or []:
                name = param.get("name")
                if not name or name in seen:
                    continue
                seen.add(name)
                param_type = param.get("type", "StringParameterDefinition")
                params.append(
                    {
                        "name": name,
                        "type": param_type,
                        "description": param.get("description") or "",
                        "defaultValue": (param.get("defaultParameterValue") or {}).get(
                            "value", ""
                        ),
                        "choices": param.get("choices") or [],
                        "required": True,
                        "sensitive": "Password" in param_type,
                    }
                )

        return params

    def _normalize_job(self, job):
        name = job.get("name", "")
        last_build = job.get("lastBuild") or {}
        last_success = job.get("lastSuccessfulBuild") or {}
        last_failed = job.get("lastFailedBuild") or {}

        return {
            "path": name,
            "name": name,
            "platform": classify_platform(name),
            "view": JENKINS_VIEW,
            "color": job.get("color", "notbuilt"),
            "url": job.get("url", ""),
            "buildable": job.get("buildable", True),
            "lastBuild": {
                "number": last_build.get("number"),
                "result": last_build.get("result"),
                "timestamp": last_build.get("timestamp"),
                "url": last_build.get("url"),
            }
            if last_build
            else None,
            "lastSuccessfulBuild": {
                "number": last_success.get("number"),
                "timestamp": last_success.get("timestamp"),
            }
            if last_success
            else None,
            "lastFailedBuild": {
                "number": last_failed.get("number"),
                "timestamp": last_failed.get("timestamp"),
            }
            if last_failed
            else None,
        }

    def _fetch_view_jobs(self):
        api_path = (
            f"view/{urllib.parse.quote(JENKINS_VIEW)}/api/json"
            f"?tree={urllib.parse.quote(JENKINS_JOB_TREE)}"
        )
        with self._jenkins_request(api_path) as response:
            payload = json.loads(response.read().decode("utf-8"))
        return [self._normalize_job(job) for job in payload.get("jobs", [])]

    def _proxy_jenkins_jobs(self):
        try:
            jobs = self._fetch_view_jobs()
            self._send_json(
                200,
                {
                    "jobs": jobs,
                    "errors": [],
                    "jenkinsBaseUrl": JENKINS_BASE_URL,
                    "jenkinsView": JENKINS_VIEW,
                },
            )
        except urllib.error.HTTPError as error:
            self._send_json(
                502,
                {
                    "jobs": [],
                    "errors": [{"view": JENKINS_VIEW, "status": error.code}],
                    "jenkinsBaseUrl": JENKINS_BASE_URL,
                    "jenkinsView": JENKINS_VIEW,
                },
            )
        except OSError as error:
            self._send_json(
                502,
                {
                    "jobs": [],
                    "errors": [{"view": JENKINS_VIEW, "message": str(error)}],
                    "jenkinsBaseUrl": JENKINS_BASE_URL,
                    "jenkinsView": JENKINS_VIEW,
                },
            )

    def _proxy_jenkins_job_parameters(self, job_name):
        try:
            api_path = (
                f"job/{urllib.parse.quote(job_name)}/api/json"
                f"?tree={urllib.parse.quote(JENKINS_PARAMETER_TREE)}"
            )
            with self._jenkins_request(api_path) as response:
                payload = json.loads(response.read().decode("utf-8"))

            parameters = self._extract_parameters(payload)
            self._send_json(
                200,
                {
                    "jobName": job_name,
                    "parameters": parameters,
                    "buildable": payload.get("buildable", True),
                },
            )
        except urllib.error.HTTPError as error:
            self._send_json(
                error.code,
                {"jobName": job_name, "error": f"Jenkins returned HTTP {error.code}"},
            )
        except OSError as error:
            self._send_json(502, {"jobName": job_name, "error": str(error)})

    def _proxy_jenkins_job_build(self, job_name):
        try:
            payload = self._read_json_body()
            parameters = payload.get("parameters") or {}

            api_path = (
                f"job/{urllib.parse.quote(job_name)}/api/json"
                f"?tree={urllib.parse.quote(JENKINS_PARAMETER_TREE)}"
            )
            with self._jenkins_request(api_path) as response:
                job_payload = json.loads(response.read().decode("utf-8"))

            definitions = self._extract_parameters(job_payload)
            build_values = {}

            for param in definitions:
                name = param["name"]
                if name in parameters:
                    build_values[name] = str(parameters[name])
                elif param.get("defaultValue") not in (None, ""):
                    build_values[name] = str(param["defaultValue"])

            queue_id = self._trigger_jenkins_build(
                job_name, build_values, bool(definitions)
            )

            self._send_json(
                200,
                {
                    "jobName": job_name,
                    "queued": True,
                    "queueId": queue_id,
                    "message": f'Build queued for "{job_name}"',
                },
            )
        except urllib.error.HTTPError as error:
            detail = error.read().decode("utf-8", errors="ignore")[:300]
            message = f"Failed to queue build (HTTP {error.code})"
            if error.code == 403 and "crumb" in detail.lower():
                message = "Jenkins rejected the build request (CSRF). Retry in a moment."
            elif error.code == 403:
                message = "You may not have permission to run this Jenkins job."

            self._send_json(
                error.code,
                {
                    "jobName": job_name,
                    "error": message,
                    "detail": detail,
                },
            )
        except OSError as error:
            self._send_json(502, {"jobName": job_name, "error": str(error)})

    def _proxy_jenkins_queue(self, queue_id):
        try:
            self._send_json(200, self._fetch_queue_item(queue_id))
        except urllib.error.HTTPError as error:
            self._send_json(
                error.code,
                {"queueId": int(queue_id), "error": f"Jenkins returned HTTP {error.code}"},
            )
        except OSError as error:
            self._send_json(502, {"queueId": int(queue_id), "error": str(error)})

    def _proxy_jenkins_build_status(self, job_name, build_number):
        try:
            self._send_json(200, self._fetch_build_status(job_name, build_number))
        except urllib.error.HTTPError as error:
            self._send_json(
                error.code,
                {
                    "jobName": job_name,
                    "number": build_number,
                    "error": f"Jenkins returned HTTP {error.code}",
                },
            )
        except OSError as error:
            self._send_json(
                502,
                {"jobName": job_name, "number": build_number, "error": str(error)},
            )

    def _proxy_vpn_health(self):
        try:
            request = urllib.request.Request(UMS_HEALTH_URL, method="GET")
            with urllib.request.urlopen(request, timeout=8) as response:
                body = response.read()
                self.send_response(response.status)
                content_type = response.headers.get("Content-Type", "application/json")
                self.send_header("Content-Type", content_type)
                self.end_headers()
                self.wfile.write(body)
        except urllib.error.HTTPError as error:
            self.send_response(error.code)
            self.end_headers()
        except OSError:
            self.send_response(503)
            self.end_headers()


class ReusableTCPServer(socketserver.TCPServer):
    allow_reuse_address = True


def find_available_port(start_port):
    for port in range(start_port, MAX_PORT + 1):
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
            try:
                sock.bind(("", port))
                return port
            except OSError:
                continue
    raise OSError(f"No free port found between {start_port} and {MAX_PORT}")


if __name__ == "__main__":
    requested_port = int(os.environ.get("PORT", DEFAULT_PORT))
    port = find_available_port(requested_port)

    if port != requested_port:
        print(f"Port {requested_port} is in use. Using http://localhost:{port} instead.")

    with ReusableTCPServer(("", port), Handler) as httpd:
        print(f"Test Radar running at http://localhost:{port}")
        print("VPN health is proxied via /api/vpn-health")
        print("Jenkins jobs are proxied via /api/jenkins/jobs")
        print(f"Jenkins base URL: {JENKINS_BASE_URL}")
        print(f"Jenkins view: {JENKINS_VIEW}")
        httpd.serve_forever()
