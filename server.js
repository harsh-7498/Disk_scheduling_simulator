const express = require("express");
const path = require("path");

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = "0.0.0.0";

app.use("/vendor/jspdf", express.static(path.join(__dirname, "node_modules/jspdf/dist")));
app.use(express.static(path.join(__dirname, "public")));
app.use(express.static(path.join(__dirname)));

app.get("*", (_req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

app.listen(PORT, HOST, () => {
  console.log(`DiskLab server running at http://${HOST}:${PORT}`);
});
