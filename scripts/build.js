import fs from "node:fs";
fs.mkdirSync("dist", { recursive: true });
for (let item of ["index.html", "css", "js", "data"])
  fs.cpSync(item, "dist/" + item, { recursive: true });
