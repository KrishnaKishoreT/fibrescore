const fs = require("fs");
const path = require("path");

const SITE = "https://fibrescore.in";
const html = fs.readFileSync("foods.html", "utf8");

// Extract the FOODS array from foods.html
const match = html.match(/const FOODS = (\[[\s\S]*?\n\s*\]);/);
if (!match) {
  throw new Error("Could not find const FOODS = [...] in foods.html");
}
const FOODS = eval(match[1]);

const esc = (s = "") =>
  String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const slugify = (id) => String(id).toLowerCase().replace(/_/g, "-");

// Optional curated fun facts for top-searched foods (add more anytime!)
const FUN_FACTS = {
  pineapple: {
    hook: "It digests you back",
    body: "Pineapple contains bromelain, a protein-digesting enzyme that tenderizes meat—and explains why your tongue tingles after eating a lot."
  },
  guava: {
    hook: "Quietly beats apples & bananas",
    body: "One whole guava delivers more fibre than two medium bananas—and the edible seeds carry most of the gut-friendly crunch."
  },
  potato: {
    hook: "Cool it for bonus gut fuel",
    body: "Letting boiled potatoes cool down converts part of their starch into resistant starch, which acts like prebiotic fibre for gut bacteria."
  },
  idli: {
    hook: "Fermented, yet light on fibre",
    body: "Idli batter fermentation helps digestion and mineral absorption, but 2 plain idlis still have relatively little fibre unless paired with thick sambar."
  },
  curd: {
    hook: "Probiotics without prebiotics",
    body: "Plain curd gives beneficial live bacteria, but 0g fibre to feed them. Stirring in 1 tsp chia or flaxseeds completes the pair."
  },
  soya_chunks: {
    hook: "Rare protein + fibre combo",
    body: "Unlike paneer, chicken, or eggs (0g fibre), boiled soya chunks bring both strong plant protein and meaningful dietary fibre in one bowl."
  },
  popcorn: {
    hook: "Actually a whole grain",
    body: "Plain air-popped popcorn keeps the entire corn kernel intact, packing more fibre per 100g than many supermarket 'multigrain' snacks."
  },
  isabgol: {
    hook: "Forms a gentle gel in water",
    body: "Psyllium husk is rich in soluble fibre that absorbs water and slows digestion—which is why it works best mixed into a full glass of water."
  }
};

// Precompute top fibre food per category for Tile 4 comparisons
const topByCategory = {};
FOODS.forEach((item) => {
  const cat = item.category;
  if (!topByCategory[cat] || item.fibrePerUnit > topByCategory[cat].fibrePerUnit) {
    topByCategory[cat] = item;
  }
});

const urls = [`${SITE}/`, `${SITE}/foods`];

FOODS.forEach((f) => {
  const slug = slugify(f.id);
  const dir = path.join("foods", slug);
  fs.mkdirSync(dir, { recursive: true });

  const url = `${SITE}/foods/${slug}`;
  urls.push(url);

  const aliasText = f.aliases.slice(0, 6).join(", ");
  const title = `Fibre in ${f.name} (${f.aliases.slice(0, 2).join(" / ")}) — FibreScore`;
  const desc = `${f.name} has ~${f.fibrePer100g.toFixed(1)}g fibre (${f.per100gLabel.toLowerCase()}) and ~${f.fibrePerUnit.toFixed(1)}g per ${f.unitLabel}. Also known as: ${aliasText}.`;
  const badgeClass =
    f.level === "high" ? "badge-high" : f.level === "mod" ? "badge-mod" : "badge-low";

  // Tile 1: Fun Fact or Tip Hook
  const curated = FUN_FACTS[f.id];
  const tile1Title = curated ? curated.hook : "Good to know";
  const tile1Body = curated ? curated.body : f.tip;

  // Tile 2: % of Daily Fibre Goal (based on 28g typical daily reference)
  const pct = Math.min(100, Math.round((f.fibrePerUnit / 28) * 100));
  const tile2Body =
    f.fibrePerUnit <= 0.1
      ? `1 ${f.unitLabel} contributes ~0% of a typical 25–30g daily fibre target. Pair it with fibre-rich sides.`
      : `1 ${f.unitLabel} (~${f.fibrePerUnit.toFixed(1)}g) covers roughly ${pct}% of a typical 25–30g daily fibre target.`;

  // Tile 3: How to Balance / Pair It
  let tile3Title = "Keep the momentum";
  let tile3Body = "Already a solid fibre pick—drink plenty of water across the day so fibre moves smoothly through your gut.";
  if (f.level === "low") {
    tile3Title = "Easy fibre fix";
    tile3Body =
      "Pair with 1 katori of raw cucumber-carrot salad, thick sambar/dal, or 1 tbsp roasted flax/chia seeds to balance the plate.";
  } else if (f.level === "mod") {
    tile3Title = "Level it up";
    tile3Body =
      "Good middle-ground food. Add a handful of nuts/seeds, leafy greens, or a whole fruit earlier in the day to hit your target.";
  }

  // Tile 4: Smart Category Comparison
  const topItem = topByCategory[f.category];
  let tile4Title = "Smart comparison";
  let tile4Body = `Part of your everyday ${f.category} group. Keep checking labels and eating whole foods over strained juices or refined flours.`;
  if (topItem && topItem.id !== f.id && topItem.fibrePerUnit > f.fibrePerUnit) {
    tile4Title = "Higher-fibre swap";
    tile4Body = `1 ${f.unitLabel} of ${f.name} (~${f.fibrePerUnit.toFixed(1)}g) vs. 1 ${topItem.unitLabel} of ${topItem.name} (~${topItem.fibrePerUnit.toFixed(1)}g).`;
  } else if (topItem && topItem.id === f.id) {
    tile4Title = "Category standout";
    tile4Body = `${f.name} sits among the highest-fibre choices per serving in the ${f.category} category on FibreScore.`;
  }

  // WhatsApp pre-filled share message
  const shareMsg = `${f.emoji} ${f.name} has ~${f.fibrePerUnit.toFixed(1)}g fibre per ${f.unitLabel} (${f.levelText}). ${tile1Title}: ${tile1Body}\n\nCheck yours on FibreScore: ${url}`;
  const waHref = `https://wa.me/?text=${encodeURIComponent(shareMsg)}`;

  // Pick up to 6 related foods from the same category
  const related = FOODS.filter((x) => x.category === f.category && x.id !== f.id).slice(0, 6);
  const relatedHtml = related
    .map(
      (r) =>
        `<a class="rel-chip" href="/foods/${slugify(r.id)}">${r.emoji} ${esc(r.name)} (~${r.fibrePerUnit.toFixed(1)}g)</a>`
    )
    .join("");

  const pageHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(desc)}" />
  <link rel="canonical" href="${url}" />
  <meta property="og:title" content="${esc(title)}" />
  <meta property="og:description" content="${esc(desc)}" />
  <meta property="og:url" content="${url}" />
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet">
  <style>
    :root {
      --bg:#f6f8f6; --surface:#fff; --primary:#156534; --primary-hover:#0f4d27;
      --primary-soft:#ecf7f0; --warm:#fff8ea; --warm-border:#f2dfb8;
      --border:#e2e8e4; --text:#112418; --muted:#53665a;
      --danger:#c5221f; --danger-bg:#fce8e6; --amber:#b06000; --amber-bg:#fef7e0;
      --good:#137333; --good-bg:#e6f4ea; --radius:18px;
    }
    *{box-sizing:border-box;margin:0;padding:0;-webkit-tap-highlight-color:transparent;}
    body{font-family:'Inter',-apple-system,BlinkMacSystemFont,sans-serif;background:var(--bg);color:var(--text);line-height:1.5;}
    .topbar{position:sticky;top:0;z-index:40;background:rgba(255,255,255,.96);backdrop-filter:blur(8px);border-bottom:1px solid #edf1ee;}
    .topbar-inner{max-width:680px;margin:0 auto;padding:0 16px;height:60px;display:flex;align-items:center;justify-content:space-between;}
    .back{text-decoration:none;font-size:14px;font-weight:600;color:var(--muted);}
    .back:hover{color:var(--primary);}
    .logo{display:flex;align-items:center;gap:7px;font-weight:800;font-size:18px;color:var(--primary);text-decoration:none;}
    .logo-dot{width:9px;height:9px;border-radius:99px;background:#22a053;}
    .container{max-width:680px;margin:0 auto;padding:24px 16px 60px;}
    .card{background:#fff;border:1px solid var(--border);border-radius:var(--radius);padding:22px;box-shadow:0 4px 16px rgba(17,36,24,.04);margin-bottom:16px;}
    .top{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin-bottom:8px;}
    h1{font-size:24px;font-weight:800;line-height:1.2;}
    .aliases{font-size:13px;color:var(--muted);margin-bottom:16px;}
    .badge{font-size:11px;font-weight:700;padding:5px 11px;border-radius:99px;white-space:nowrap;}
    .badge-high{background:var(--good-bg);color:var(--good);}
    .badge-mod{background:var(--amber-bg);color:var(--amber);}
    .badge-low{background:var(--danger-bg);color:var(--danger);}
    .qty-row{display:flex;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:16px;font-size:13.5px;font-weight:600;color:var(--muted);}
    .stepper{display:inline-flex;align-items:center;background:var(--primary);border-radius:99px;padding:3px;gap:14px;}
    .step-btn{width:30px;height:30px;border-radius:99px;border:none;background:rgba(255,255,255,.2);color:#fff;font-size:18px;font-weight:700;cursor:pointer;}
    .step-val{color:#fff;font-size:15px;font-weight:800;min-width:18px;text-align:center;}
    .metrics{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:14px;}
    .metric-box{background:var(--bg);border-radius:12px;padding:14px 10px;text-align:center;}
    .metric-box.live{background:var(--primary-soft);border:1px solid #cce7d4;}
    .metric-label{font-size:11.5px;font-weight:600;color:var(--muted);margin-bottom:3px;}
    .metric-val{font-size:22px;font-weight:800;}
    .metric-box.live .metric-val{color:var(--primary);}
    .tip-box{background:var(--warm);border:1px solid var(--warm-border);border-radius:12px;padding:12px 14px;font-size:13px;color:#5c3b00;}

    /* Shareable Insight Tiles */
    .tiles-head{font-size:15px;font-weight:800;margin:20px 0 10px;display:flex;align-items:center;justify-content:space-between;}
    .tiles-hint{font-size:12px;font-weight:500;color:var(--muted);}
    .tiles-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:14px;}
    .tile{border-radius:16px;padding:15px;border:1px solid transparent;display:flex;flex-direction:column;gap:5px;}
    .tile-tag{font-size:10.5px;font-weight:800;letter-spacing:.04em;text-transform:uppercase;opacity:.75;}
    .tile-title{font-size:14.5px;font-weight:800;line-height:1.25;}
    .tile-body{font-size:12.5px;line-height:1.45;opacity:.92;}
    .t-fact{background:#fff8ea;border-color:#f2dfb8;color:#4a2f00;}
    .t-goal{background:#ecf7f0;border-color:#c6e6d0;color:#0f3d21;}
    .t-pair{background:#eef4ff;border-color:#cadbfe;color:#15366b;}
    .t-swap{background:#f7f1ff;border-color:#e0cffc;color:#3d1f66;}

    .share-row{display:flex;gap:10px;flex-wrap:wrap;margin-bottom:18px;}
    .btn-wa{display:inline-flex;align-items:center;gap:8px;background:#1e8e3e;color:#fff;text-decoration:none;border-radius:12px;padding:11px 18px;font-size:13.5px;font-weight:700;}
    .btn-wa:hover{background:#15702f;}

    .nudge{background:var(--primary-soft);border:1.5px solid #b8dec5;border-radius:var(--radius);padding:20px;margin-bottom:16px;}
    .nudge h2{font-size:17px;font-weight:800;margin-bottom:4px;}
    .nudge p{font-size:13.5px;color:var(--muted);margin-bottom:12px;}
    .btn{display:inline-block;background:var(--primary);color:#fff;text-decoration:none;border-radius:12px;padding:12px 20px;font-size:14px;font-weight:700;}
    .rel-title{font-size:15px;font-weight:800;margin-bottom:10px;}
    .rel-grid{display:flex;flex-wrap:wrap;gap:8px;}
    .rel-chip{text-decoration:none;font-size:12.5px;font-weight:600;color:var(--text);background:#fff;border:1px solid var(--border);border-radius:99px;padding:7px 12px;}
    .rel-chip:hover{border-color:var(--primary);color:var(--primary);}

    @media (max-width:520px){
      .tiles-grid{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;padding-bottom:6px;gap:10px;}
      .tile{min-width:80%;scroll-snap-align:start;}
    }
  </style>
</head>
<body>
  <header class="topbar">
    <div class="topbar-inner">
      <a href="/foods" class="back">← All Foods</a>
      <a href="/" class="logo"><span class="logo-dot"></span>FibreScore</a>
      <a href="/" class="back">Quiz →</a>
    </div>
  </header>

  <main class="container">
    <article class="card">
      <div class="top">
        <h1>${f.emoji} Fibre in ${esc(f.name)}</h1>
        <span class="badge ${badgeClass}">${esc(f.levelText)}</span>
      </div>
      <div class="aliases">Also known as: ${esc(aliasText)}</div>

      <div class="qty-row">
        <span>Quantity:</span>
        <div class="stepper">
          <button class="step-btn" onclick="changeQty(-1)">−</button>
          <span class="step-val" id="qty-val">1</span>
          <button class="step-btn" onclick="changeQty(1)">+</button>
        </div>
        <span id="unit-text">${esc(f.unitLabel)} <span style="font-weight:400;">(${esc(f.servingNote)})</span></span>
      </div>

      <div class="metrics">
        <div class="metric-box">
          <div class="metric-label">${esc(f.per100gLabel)}</div>
          <div class="metric-val">~${f.fibrePer100g.toFixed(1)}g</div>
        </div>
        <div class="metric-box live">
          <div class="metric-label" id="live-label">1 ${esc(f.unitLabel)}</div>
          <div class="metric-val" id="live-val">~${f.fibrePerUnit.toFixed(1)}g</div>
        </div>
      </div>

      <div class="tip-box">💡 <strong>Tip:</strong> ${esc(f.tip)}</div>
    </article>

    <div class="tiles-head">
      <span>Quick Insights</span>
      <span class="tiles-hint">Swipe cards on mobile →</span>
    </div>
    <section class="tiles-grid">
      <div class="tile t-fact">
        <div class="tile-tag">Wait, really?</div>
        <div class="tile-title">${esc(tile1Title)}</div>
        <div class="tile-body">${esc(tile1Body)}</div>
      </div>
      <div class="tile t-goal">
        <div class="tile-tag">Daily Fibre Share</div>
        <div class="tile-title">~${pct}% of daily goal</div>
        <div class="tile-body">${esc(tile2Body)}</div>
      </div>
      <div class="tile t-pair">
        <div class="tile-tag">How to Balance</div>
        <div class="tile-title">${esc(tile3Title)}</div>
        <div class="tile-body">${esc(tile3Body)}</div>
      </div>
      <div class="tile t-swap">
        <div class="tile-tag">Smart Swap</div>
        <div class="tile-title">${esc(tile4Title)}</div>
        <div class="tile-body">${esc(tile4Body)}</div>
      </div>
    </section>

    <div class="share-row">
      <a class="btn-wa" href="${waHref}" target="_blank" rel="noopener">📤 Share on WhatsApp</a>
    </div>

    <section class="nudge">
      <h2>Want to check your full day?</h2>
      <p>See if your complete meals hit your 25–30g daily fibre target.</p>
      <a href="/" class="btn">Check My FibreScore →</a>
    </section>

    <section>
      <div class="rel-title">Related Indian foods</div>
      <div class="rel-grid">${relatedHtml}</div>
    </section>
  </main>

  <script>
    let qty = 1;
    const perUnit = ${f.fibrePerUnit};
    const unitLabel = ${JSON.stringify(f.unitLabel)};
    const unitPlural = ${JSON.stringify(f.unitPlural)};
    const note = ${JSON.stringify(f.servingNote)};
    function changeQty(delta) {
      qty = Math.max(1, Math.min(10, qty + delta));
      const u = qty === 1 ? unitLabel : unitPlural;
      document.getElementById("qty-val").textContent = qty;
      document.getElementById("live-label").textContent = qty + " " + u;
      document.getElementById("live-val").textContent = "~" + (qty * perUnit).toFixed(1) + "g";
      document.getElementById("unit-text").innerHTML = u + ' <span style="font-weight:400;">(' + note + ')</span>';
    }
  </script>
</body>
</html>`;

  fs.writeFileSync(path.join(dir, "index.html"), pageHtml, "utf8");
});

// Generate sitemap.xml
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${u}</loc></url>`).join("\n")}
</urlset>`;

fs.writeFileSync("sitemap.xml", sitemap, "utf8");
console.log(`Generated ${FOODS.length} food pages with 4 insight tiles and sitemap.xml`);
