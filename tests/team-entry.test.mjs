import assert from "node:assert/strict";
import test from "node:test";
import { salesByProject, shiftMonth } from "../lib/team-entry.ts";

test("month selection crosses years in both directions", () => {
  assert.equal(shiftMonth("2026-12", 1), "2027-01");
  assert.equal(shiftMonth("2026-01", -1), "2025-12");
});

test("booked sales include reversals and keep projects with the same name separate", () => {
  const sale = { project_title:"制作", project_id:"first", kind:"sale", amount:15000 };
  assert.deepEqual(salesByProject([sale, {...sale,amount:-3000}, {...sale,project_id:"other"}, {...sale,kind:"need",amount:null}]),
    [{title:"制作",total:15000},{title:"制作",total:12000}]);
});
