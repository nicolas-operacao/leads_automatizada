const express = require("express");

const app = express();
const PORT = process.env.PORT || 3000;

const UPSTASH_REDIS_REST_URL = process.env.UPSTASH_REDIS_REST_URL;
const UPSTASH_REDIS_REST_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN;

// Ajuste aqui se quiser outro fuso
const TIME_ZONE = "America/Sao_Paulo";

const vendedores = [
  "https://wa.me/5511979670200",
  "https://wa.me/5511979670546",
  "https://wa.me/5511985127665",
  "https://wa.me/5511952729377",
  "https://wa.me/5511979670625"
];

async function redis(path) {
  const res = await fetch(`${UPSTASH_REDIS_REST_URL}${path}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${UPSTASH_REDIS_REST_TOKEN}`
    }
  });

  const data = await res.json();

  if (!res.ok || data.error) {
    throw new Error(data.error || "Erro no Upstash");
  }

  return data.result;
}

function getBrazilDateParts() {
  const now = new Date();

  const formatter = new Intl.DateTimeFormat("pt-BR", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hourCycle: "h23"
  });

  const parts = formatter.formatToParts(now);
  const map = {};

  for (const part of parts) {
    if (part.type !== "literal") {
      map[part.type] = part.value;
    }
  }

  return {
    year: map.year,
    month: map.month,
    day: map.day,
    hour: Number(map.hour)
  };
}

function getPeriodKey() {
  const { year, month, day, hour } = getBrazilDateParts();
  const dateKey = `${year}-${month}-${day}`;

  if (hour >= 9 && hour < 14) {
    return {
      dateKey,
      period: "manha",
      label: "09:00-14:00"
    };
  }

  if (hour >= 14 && hour < 18) {
    return {
      dateKey,
      period: "tarde",
      label: "14:00-18:00"
    };
  }

  return {
    dateKey,
    period: "fora_janela",
    label: "fora_da_janela"
  };
}

app.get("/", (req, res) => {
  res.send("Sistema online. Use /contato e /status");
});

app.get("/contato", async (req, res) => {
  try {
    const contadorGlobal = Number(await redis("/incr/lead_counter"));
    const index = (contadorGlobal - 1) % vendedores.length;
    const destino = vendedores[index];

    const { dateKey, period } = getPeriodKey();

    await redis(`/incr/clicks:${dateKey}:total`);

    if (period === "manha" || period === "tarde") {
      await redis(`/incr/clicks:${dateKey}:${period}`);
    } else {
      await redis(`/incr/clicks:${dateKey}:fora_janela`);
    }

    console.log(`Clique ${contadorGlobal} -> vendedor ${index + 1}`);
    res.redirect(destino);
  } catch (err) {
    console.error("Erro em /contato:", err.message);
    res.status(500).send(`Erro ao redirecionar lead: ${err.message}`);
  }
});

app.get("/status", async (req, res) => {
  try {
    const { dateKey } = getPeriodKey();

    const total = Number((await redis(`/get/clicks:${dateKey}:total`)) || 0);
    const manha = Number((await redis(`/get/clicks:${dateKey}:manha`)) || 0);
    const tarde = Number((await redis(`/get/clicks:${dateKey}:tarde`)) || 0);
    const foraJanela = Number((await redis(`/get/clicks:${dateKey}:fora_janela`)) || 0);
    const totalDistribuido = Number((await redis("/get/lead_counter")) || 0);

    res.json({
      data: dateKey,
      total_do_dia: total,
      faixa_09_14: manha,
      faixa_14_18: tarde,
      fora_da_janela: foraJanela,
      total_geral_distribuido: totalDistribuido
    });
  } catch (err) {
    console.error("Erro em /status:", err.message);
    res.status(500).send(`Erro ao consultar status: ${err.message}`);
  }
});

app.get("/reset-dia", async (req, res) => {
  try {
    const { dateKey } = getPeriodKey();

    await redis(`/set/clicks:${dateKey}:total/0`);
    await redis(`/set/clicks:${dateKey}:manha/0`);
    await redis(`/set/clicks:${dateKey}:tarde/0`);
    await redis(`/set/clicks:${dateKey}:fora_janela/0`);

    res.send(`Contadores do dia ${dateKey} resetados com sucesso.`);
  } catch (err) {
    console.error("Erro em /reset-dia:", err.message);
    res.status(500).send(`Erro ao resetar dia: ${err.message}`);
  }
});

app.listen(PORT, () => {
  console.log(`Servidor rodando na porta ${PORT}`);
});