import { toCsv } from "../src/lib/csv";
const out = toCsv(["a", "b"], [["=SUM(A1)", 'he said "hi", ok'], [-5 as unknown as string, null]]);
console.log(JSON.stringify(out));
