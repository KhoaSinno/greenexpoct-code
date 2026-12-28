import { runWeightedVisitorFlow } from "./lib/flows.js";

export const options = {
  stages: [
    { duration: "20s", target: 20 },  // Normal baseline
    { duration: "15s", target: 300 }, // Opening ceremony QR scan spike!
    { duration: "45s", target: 300 }, // Hold peak burst
    { duration: "15s", target: 20 },  // Drop back to baseline
    { duration: "20s", target: 20 },  // Verify clean recovery
    { duration: "10s", target: 0 },   // Ramp down
  ],
  thresholds: {
    http_req_failed: ["rate<0.01"],
    http_req_duration: ["p(50)<600", "p(95)<1500", "p(99)<2500"],
    checks: ["rate>0.99"],
  },
};

export default function () {
  runWeightedVisitorFlow(0.8, 2.0);
}
