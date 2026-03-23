const express = require("express");

const app = express();
const PORT = 3000;

// 🔑 COLE AQUI
const UPSTASH_REDIS_REST_URL = "COLE_SUA_REST_URL";
const UPSTASH_REDIS_REST_TOKEN = "COLE_SEU_TOKEN";

// 📲 vendedores
const vendedores = [
  "https://wa.me/5511979670200",
  "https://wa.me/5511979670546",
  "https://wa.me/5511985127665",
  "https://wa.me/5511952729377",
  "https://wa.me/5511979670625"
];

// 🔁 função para chamar Upstash
async function redis(path) {
  const res = await fetch(`${ 'https://singular-bass-82378.upstash.io'}${path}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${"gQAAAAAAAUHKAAIncDEzYWJkN2E0YjlhMTM0ODZkOWQwMjc4NmZiMTEyZjhiYnAxODIzNzg"}`
    }
  });

  const data = await res.json();
  return data.result;
}

// 🧠 rota principal
app.get("/contato", async (req, res) => {
  try {
    const contador = await redis("/incr/lead_counter");

    const index = (contador - 1) % vendedores.length;

    console.log("Clique:", contador, "-> vendedor", index + 1);

    res.redirect(vendedores[index]);
  } catch (err) {
    console.error(err);
    res.send("Erro ao redirecionar lead");
  }
});

// status
app.get("/status", async (req, res) => {
  const total = await redis("/get/lead_counter");
  res.json({ total });
});

app.listen(PORT, () => {
  console.log("Rodando em http://localhost:3000");
});