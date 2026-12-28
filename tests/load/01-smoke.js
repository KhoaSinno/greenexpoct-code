import {
  visitHomepage,
  scanQrProduct,
  openTour360,
  browseNewsroom,
  checkHealthAndFeeds,
} from "./lib/flows.js";
import { sleep } from "k6";

export const options = {
  vus: 8,
  duration: "30s",
  thresholds: {
    http_req_failed: ["rate==0"],
    http_req_duration: ["p(50)<250", "p(95)<600", "p(99)<1000"],
    checks: ["rate==1"],
  },
};

export default function () {
  visitHomepage();
  sleep(0.5);
  scanQrProduct();
  sleep(0.5);
  openTour360();
  sleep(0.5);
  browseNewsroom();
  sleep(0.5);
  checkHealthAndFeeds();
  sleep(1);
}
