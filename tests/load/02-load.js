import { runWeightedVisitorFlow } from "./lib/flows.js";

export const options = {
  stages: [
    { duration: "30s", target: 50 },  // Ramp up to 50 concurrent visitors
    { duration: "30s", target: 100 }, // Ramp up to 100 concurrent visitors
    { duration: "60s", target: 100 }, // Sustain 100 concurrent visitors
    { duration: "20s", target: 0 },   // Cool down
  ],
  thresholds: {
    http_req_failed: ["rate<0.005"],
    http_req_duration: ["p(50)<350", "p(95)<800", "p(99)<1500"],
    checks: ["rate>0.995"],
  },
};

export default function () {
  runWeightedVisitorFlow(1, 2.5);
}
