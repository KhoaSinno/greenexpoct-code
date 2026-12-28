import { runWeightedVisitorFlow } from "./lib/flows.js";

export const options = {
  stages: [
    { duration: "30s", target: 100 },
    { duration: "30s", target: 200 },
    { duration: "30s", target: 350 },
    { duration: "30s", target: 500 },
    { duration: "20s", target: 0 },
  ],
  thresholds: {
    http_req_failed: ["rate<0.05"],
    http_req_duration: ["p(95)<2500"],
  },
};

export default function () {
  runWeightedVisitorFlow(0.5, 1.5);
}
