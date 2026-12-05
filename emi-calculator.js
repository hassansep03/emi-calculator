/* <emi-calculator> : a self-contained custom element (Shadow DOM). */
const template = document.createElement('template');
template.innerHTML = `
<style>
  :host {
    display: block;
    --ink: #12332e; --line: #c9d6d1; --principal: #2f8f78;
    --interest: #e0a526; --alert: #b3261e;
    font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
    color: var(--ink);
  }
  * { box-sizing: border-box; }
  .card {
    display: grid; grid-template-columns: repeat(auto-fit, minmax(290px, 1fr));
    background: #fff; border: 2px solid var(--ink); border-radius: 14px; overflow: hidden;
  }
  .inputs { padding: 28px; display: grid; gap: 18px; align-content: start; }
  .results { padding: 28px; background: var(--ink); color: #f3f7f5; display: grid; gap: 18px; align-content: start; }
  label { display: block; font-weight: 600; margin-bottom: 6px; }
  .row { display: flex; gap: 8px; }
  input, select {
    width: 100%; font: inherit; color: var(--ink); background: #fff;
    padding: 10px 12px; border: 1.5px solid var(--line); border-radius: 8px;
  }
  select { width: auto; }
  input:focus-visible, select:focus-visible { outline: 3px solid var(--interest); outline-offset: 1px; }
  input[aria-invalid="true"] { border-color: var(--alert); background: #fff6f5; }
  .hint { font-size: .85rem; color: #50706a; margin-top: 4px; }
  .err { color: var(--alert); font-size: .875rem; min-height: 1.3em; margin-top: 2px; }
  .emi-label { margin: 0; opacity: .8; }
  .emi { font-family: Georgia, "Times New Roman", serif; font-size: clamp(2.3rem, 9vw, 3.3rem); line-height: 1.05; margin: 0; }
  dl { margin: 0; display: grid; grid-template-columns: 1fr auto; gap: 6px 12px; }
  dt { opacity: .8; } dd { margin: 0; font-weight: 700; text-align: right; }
  .split { display: flex; height: 14px; border-radius: 7px; overflow: hidden; background: #2b4d47; }
  .split span { display: block; transition: width .3s ease; }
  .legend { display: flex; gap: 16px; font-size: .85rem; flex-wrap: wrap; }
  .dot { display: inline-block; width: 10px; height: 10px; border-radius: 50%; margin-right: 6px; }
  svg { width: 100%; height: auto; display: block; border-radius: 8px; }
  input[type=range] { padding: 0; accent-color: var(--interest); }
  .scrub { font-size: .9rem; min-height: 2.8em; }
  .empty { opacity: .8; }
  @media (prefers-reduced-motion: reduce) { .split span { transition: none; } }
</style>
<div class="card">
  <form class="inputs" novalidate>
    <div>
      <label for="amount">Loan amount (₹)</label>
      <input id="amount" type="number" inputmode="decimal" value="500000" min="10000" max="100000000" step="any" aria-describedby="amount-err">
      <div class="err" id="amount-err"></div>
    </div>
    <div>
      <label for="rate">Interest rate (% per year)</label>
      <input id="rate" type="number" inputmode="decimal" value="9.5" min="0" max="40" step="any" aria-describedby="rate-err">
      <div class="err" id="rate-err"></div>
    </div>
    <div>
      <label for="tenure">Tenure</label>
      <div class="row">
        <input id="tenure" type="number" inputmode="numeric" value="5" min="1" step="1" aria-describedby="tenure-err">
        <select id="unit" aria-label="Tenure unit"><option value="y">Years</option><option value="m">Months</option></select>
      </div>
      <div class="err" id="tenure-err"></div>
      <div class="hint">Between 1 month and 30 years.</div>
    </div>
  </form>
  <section class="results" aria-live="polite">
    <div>
      <p class="emi-label">Monthly EMI</p>
      <p class="emi" id="emi">–</p>
    </div>
    <dl>
      <dt>Total interest</dt><dd id="interest">–</dd>
      <dt>Total payment</dt><dd id="total">–</dd>
    </dl>
    <div id="visual">
      <div class="split" aria-hidden="true"><span id="pbar" style="background:var(--principal)"></span><span id="ibar" style="background:var(--interest)"></span></div>
      <div class="legend"><span><i class="dot" style="background:var(--principal)"></i>Principal <b id="ppct"></b></span><span><i class="dot" style="background:var(--interest)"></i>Interest <b id="ipct"></b></span></div>
      <p class="hint" style="color:#b9cfc9;margin:14px 0 6px">Share of each EMI over time</p>
      <svg viewBox="0 0 300 100" preserveAspectRatio="none" role="img" aria-label="Chart: the interest share of each EMI falls as the loan is repaid">
        <polygon id="parea" fill="var(--principal)"></polygon>
        <polygon id="iarea" fill="var(--interest)"></polygon>
        <line id="cursor" y1="0" y2="100" stroke="#fff" stroke-width="1.5" vector-effect="non-scaling-stroke"></line>
      </svg>
      <label for="scrub" style="margin:12px 0 4px;font-weight:400">Move through the loan</label>
      <input id="scrub" type="range" min="1" max="60" value="1">
      <p class="scrub" id="scrubtext"></p>
    </div>
    <p class="empty" id="empty" hidden>Fix the highlighted fields to see your EMI.</p>
  </section>
</div>`;

class EmiCalculator extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' }).append(template.content.cloneNode(true));
    this.$ = (id) => this.shadowRoot.getElementById(id);
    this.money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
  }

  connectedCallback() {
    ['amount', 'rate', 'tenure', 'unit'].forEach((id) =>
      this.$(id).addEventListener('input', () => this.update()));
    this.$('scrub').addEventListener('input', () => this.showMonth());
    this.update();
  }

  /* Returns { ok, amount, rate, months }; writes error messages next to fields. */
  validate() {
    const amount = this.$('amount').valueAsNumber;
    const rate = this.$('rate').valueAsNumber;
    const tenure = this.$('tenure').valueAsNumber;
    const unit = this.$('unit').value;
    const errors = { amount: '', rate: '', tenure: '' };

    if (Number.isNaN(amount)) errors.amount = 'Enter the loan amount.';
    else if (amount < 10000 || amount > 100000000) errors.amount = 'Amount must be between ₹10,000 and ₹10,00,00,000.';

    if (Number.isNaN(rate)) errors.rate = 'Enter the yearly interest rate.';
    else if (rate < 0 || rate > 40) errors.rate = 'Rate must be between 0% and 40%.';

    if (Number.isNaN(tenure)) errors.tenure = 'Enter the tenure.';
    else if (!Number.isInteger(tenure)) errors.tenure = 'Use a whole number.';
    else {
      const months = unit === 'y' ? tenure * 12 : tenure;
      if (months < 1 || months > 360) errors.tenure = 'Tenure must be 1 month to 30 years.';
    }

    for (const key of Object.keys(errors)) {
      this.$(key).setAttribute('aria-invalid', errors[key] ? 'true' : 'false');
      this.$(key + '-err').textContent = errors[key];
    }
    const ok = !errors.amount && !errors.rate && !errors.tenure;
    return { ok, amount, rate, months: unit === 'y' ? tenure * 12 : tenure };
  }

  update() {
    const { ok, amount, rate, months } = this.validate();
    this.$('visual').hidden = !ok;
    this.$('empty').hidden = ok;
    if (!ok) {
      ['emi', 'interest', 'total'].forEach((id) => (this.$(id).textContent = '–'));
      return;
    }

    // EMI = P·r·(1+r)^n / ((1+r)^n − 1), r = monthly rate. If r = 0, EMI = P/n.
    const r = rate / 12 / 100;
    const emi = r === 0 ? amount / months
      : (amount * r * Math.pow(1 + r, months)) / (Math.pow(1 + r, months) - 1);
    const total = emi * months;
    const interest = total - amount;

    this.$('emi').textContent = this.money.format(emi);
    this.$('interest').textContent = this.money.format(interest);
    this.$('total').textContent = this.money.format(total);

    const pPct = Math.round((amount / total) * 100);
    this.$('pbar').style.width = pPct + '%';
    this.$('ibar').style.width = 100 - pPct + '%';
    this.$('ppct').textContent = pPct + '%';
    this.$('ipct').textContent = 100 - pPct + '%';

    // Month-by-month split (amortization schedule).
    this.schedule = [];
    let balance = amount;
    for (let m = 1; m <= months; m++) {
      const i = balance * r;
      const p = emi - i;
      balance -= p;
      this.schedule.push({ i, p });
    }
    this.emi = emi;
    this.drawChart(months);

    const slider = this.$('scrub');
    slider.max = months;
    if (Number(slider.value) > months) slider.value = months;
    this.showMonth();
  }

  drawChart(months) {
    const W = 300, H = 100, denom = Math.max(months - 1, 1);
    const top = [];
    this.schedule.forEach((row, idx) => {
      const x = (idx / denom) * W;
      const y = H * (row.i / this.emi); // boundary: interest on top, principal below
      top.push(`${x.toFixed(1)},${y.toFixed(1)}`);
    });
    if (months === 1) top.push(`${W},${top[0].split(',')[1]}`);
    this.$('parea').setAttribute('points', `0,${H} ${top.join(' ')} ${W},${H}`);
    this.$('iarea').setAttribute('points', `0,0 ${top.join(' ')} ${W},0`);
  }

  showMonth() {
    if (!this.schedule) return;
    const months = this.schedule.length;
    const m = Math.min(Number(this.$('scrub').value), months);
    const row = this.schedule[m - 1];
    const x = ((m - 1) / Math.max(months - 1, 1)) * 300;
    this.$('cursor').setAttribute('x1', x);
    this.$('cursor').setAttribute('x2', x);
    this.$('scrubtext').textContent =
      `Month ${m}: ${this.money.format(row.p)} pays off the loan, ${this.money.format(row.i)} is interest.`;
  }
}

customElements.define('emi-calculator', EmiCalculator);
