import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { hubOrigin, onHub, HUB_PORT, HUB_PATHS } from "./hub-origin.mjs";
import { SUITE_PORTS } from "./suite-ports.mjs";

const cfg = JSON.parse(readFileSync(new URL("../apps.json", import.meta.url), "utf8"));
assert.equal(HUB_PORT, cfg.suites.msclassic.port, "HUB_PORT must equal shared/apps.json suites.msclassic.port");
assert.deepEqual(SUITE_PORTS, Object.fromEntries(Object.entries(cfg.suites).map(([n, s]) => [n, s.port])), "suite-ports.mjs must equal the ports in shared/apps.json");

const hubPaths = [...new Set(cfg.apps.filter((a) => a.suite === "msclassic").map((a) => new URL(a.url).pathname.split("/")[1]))].sort();
assert.deepEqual([...HUB_PATHS].sort(), hubPaths, "HUB_PATHS must equal the msclassic apps in shared/apps.json");

const loc = { protocol: "http:", hostname: "127.0.0.1", port: "8780", host: "127.0.0.1:8780" };
assert.equal(hubOrigin(loc), `http://127.0.0.1:${HUB_PORT}`);
assert.equal(hubOrigin({ ...loc, hostname: "hub.localhost" }), `http://hub.localhost:${HUB_PORT}`);
assert.equal(hubOrigin(loc, "https://hub.example/"), "https://hub.example");
assert.equal(hubOrigin(undefined), "");
assert.ok(!onHub({ ...loc, pathname: "/planner/" }) && onHub({ ...loc, port: String(HUB_PORT) }));
assert.ok(onHub({ ...loc, port: "8771", pathname: "/sin-builder/planner.html" }), "a container host port still counts as the hub");
assert.ok(onHub({ protocol: "https:", hostname: "hub.example", port: "", host: "hub.example" }, "https://hub.example"));
assert.ok(!onHub({ protocol: "https:", hostname: "other.example", port: "", host: "other.example" }, "https://hub.example"));
console.log("hub-origin tests passed");
