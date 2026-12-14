(() => {
    const $ = (id) => document.getElementById(id);
    const form = $("riskForm"), submitBtn = $("submitBtn"), errorNote = $("errorNote"), verdict = $("verdict");
    const incomeInput = $("person_income"), amountInput = $("loan_amnt"), percentInput = $("loan_percent_income");
    const gaugeFill = $("gaugeFill"), gaugeThreshold = $("gaugeThreshold"), probNumber = $("probNumber");
    const stampBadge = $("stampBadge"), stampText = $("stampText"), meterFill = $("meterFill");
    const factProb = $("factProb"), factThreshold = $("factThreshold"), factResult = $("factResult");
    const apiDot = $("apiDot"), apiStatusText = $("apiStatusText");
    const GAUGE_CIRCUMFERENCE = 540.35;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // ---------- Scroll reveal (rows come in one by one) ----------
    document.querySelectorAll(".ledger__section").forEach((sec) => {
        sec.querySelectorAll(".row").forEach((r, i) => r.style.setProperty("--i", i));
    });
    const io = new IntersectionObserver((entries) => {
        entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
    }, { threshold: 0.15 });
    document.querySelectorAll(".reveal").forEach((el) => io.observe(el));

    // ---------- Loan-to-income ratio + meter ----------
    function updateMeter() {
        const v = Math.min(1, Math.max(0, parseFloat(percentInput.value) || 0));
        meterFill.style.width = v * 100 + "%";
    }
    function bump(el) { el.classList.remove("bump"); void el.offsetWidth; el.classList.add("bump"); }
    function recalcPercent() {
        const income = parseFloat(incomeInput.value), amount = parseFloat(amountInput.value);
        if (income > 0 && amount >= 0) { percentInput.value = (amount / income).toFixed(2); bump(percentInput); }
        updateMeter();
    }
    incomeInput.addEventListener("input", recalcPercent);
    amountInput.addEventListener("input", recalcPercent);
    percentInput.addEventListener("input", updateMeter);
    recalcPercent();

    // ---------- Service status ----------
    fetch("/openapi.json")
        .then((res) => { if (!res.ok) throw 0; apiDot.classList.add("ok"); apiStatusText.textContent = "service ready"; })
        .catch(() => { apiDot.classList.add("down"); apiStatusText.textContent = "service unreachable"; });

    // ---------- Button ripple ----------
    submitBtn.addEventListener("click", (e) => {
        const r = submitBtn.getBoundingClientRect(), size = Math.max(r.width, r.height);
        const s = document.createElement("span");
        s.className = "ripple";
        s.style.cssText = `width:${size}px;height:${size}px;left:${e.clientX - r.left - size / 2}px;top:${e.clientY - r.top - size / 2}px`;
        submitBtn.appendChild(s);
        setTimeout(() => s.remove(), 700);
    });

    // ---------- Confetti-style particle burst ----------
    const canvas = $("fx"), ctx = canvas.getContext("2d");
    let parts = [], raf = null;
    function resize() { canvas.width = innerWidth; canvas.height = innerHeight; }
    resize(); addEventListener("resize", resize);

    function burst(x, y, colors) {
        if (reduce) return;
        for (let i = 0; i < 70; i++) {
            const a = Math.random() * Math.PI * 2, sp = 2 + Math.random() * 6;
            parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 3, life: 1, size: 2 + Math.random() * 4, c: colors[i % colors.length] });
        }
        if (!raf) raf = requestAnimationFrame(loop);
    }
    function loop() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        parts = parts.filter((p) => p.life > 0);
        parts.forEach((p) => {
            p.x += p.vx; p.y += p.vy; p.vy += 0.15; p.vx *= 0.99; p.life -= 0.016;
            ctx.globalAlpha = Math.max(p.life, 0);
            ctx.fillStyle = p.c;
            ctx.fillRect(p.x, p.y, p.size, p.size);
        });
        raf = parts.length ? requestAnimationFrame(loop) : null;
        if (!raf) ctx.clearRect(0, 0, canvas.width, canvas.height);
    }

    // ---------- Helpers ----------
    function setLoading(on) {
        submitBtn.disabled = on;
        submitBtn.classList.toggle("loading", on);
        submitBtn.querySelector(".btn-label").textContent = on ? "Reviewing file…" : "Assess risk";
    }
    function showError(m) { errorNote.hidden = true; void errorNote.offsetWidth; errorNote.textContent = m; errorNote.hidden = false; }
    function clearError() { errorNote.hidden = true; errorNote.textContent = ""; }

    function animateNumber(el, from, to, duration) {
        const start = performance.now();
        (function tick(now) {
            const t = Math.min(1, (now - start) / duration);
            el.textContent = (from + (to - from) * (1 - Math.pow(1 - t, 4))).toFixed(1);
            if (t < 1) requestAnimationFrame(tick); else el.textContent = to.toFixed(1);
        })(start);
    }

    function renderVerdict(data) {
        const pct = data.default_probability * 100, thr = data.threshold * 100;
        const high = data.default_prediction === 1;

        // reset so the animation plays again on every new result
        verdict.hidden = true; void verdict.offsetWidth;
        verdict.hidden = false;
        verdict.classList.remove("shown", "is-high", "is-low");
        verdict.classList.add(high ? "is-high" : "is-low");
        gaugeFill.style.transition = "none";
        gaugeFill.style.strokeDashoffset = GAUGE_CIRCUMFERENCE;
        void gaugeFill.getBoundingClientRect();
        gaugeFill.style.transition = "";
        verdict.scrollIntoView({ behavior: "smooth", block: "center" });

        gaugeFill.style.stroke = high ? "var(--risk-red)" : "var(--brass)";
        requestAnimationFrame(() => { gaugeFill.style.strokeDashoffset = GAUGE_CIRCUMFERENCE * (1 - pct / 100); });
        gaugeThreshold.style.transform = `rotate(${thr * 3.6}deg)`;
        animateNumber(probNumber, 0, pct, 1400);

        // stamp slam
        const wrap = stampBadge.parentElement;
        stampBadge.classList.remove("stamp--in", "risk-high");
        wrap.classList.remove("hit"); void stampBadge.offsetWidth;
        if (high) stampBadge.classList.add("risk-high");
        stampText.textContent = high ? "HIGH RISK" : "LOW RISK";
        setTimeout(() => {
            stampBadge.classList.add("stamp--in");
            wrap.classList.add("hit");
            verdict.classList.add("shown");
            const r = stampBadge.getBoundingClientRect();
            burst(r.left + r.width / 2, r.top + r.height / 2,
                high ? ["#c1584d", "#e08a7f", "#8a744f"] : ["#5f9270", "#c7a468", "#f0d79a"]);
            if (high && !reduce) verdict.animate(
                [{ transform: "translateX(0)" }, { transform: "translateX(-6px)" }, { transform: "translateX(6px)" }, { transform: "translateX(-3px)" }, { transform: "translateX(0)" }],
                { duration: 400, delay: 150 });
        }, 700);

        factProb.textContent = `${pct.toFixed(1)}%`;
        factThreshold.textContent = `${thr.toFixed(1)}%`;
        factResult.textContent = data.Result;
    }

    // ---------- Submit ----------
    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        clearError();
        setLoading(true);
        const payload = {
            person_age: parseInt($("person_age").value, 10),
            person_income: parseFloat(incomeInput.value),
            person_home_ownership: $("person_home_ownership").value,
            person_emp_length: parseFloat($("person_emp_length").value),
            loan_intent: $("loan_intent").value,
            loan_grade: $("loan_grade").value,
            loan_amnt: parseFloat(amountInput.value),
            loan_int_rate: parseFloat($("loan_int_rate").value),
            loan_percent_income: parseFloat(percentInput.value),
            cb_person_default_on_file: $("cb_person_default_on_file").value,
            cb_person_cred_hist_length: parseInt($("cb_person_cred_hist_length").value, 10),
        };
        try {
            const res = await fetch("/predict", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
            if (!res.ok) {
                const body = await res.json().catch(() => null);
                throw new Error(body && body.detail ? JSON.stringify(body.detail) : `HTTP ${res.status}`);
            }
            renderVerdict(await res.json());
        } catch (err) {
            showError(`Could not reach the ledger. ${err.message || "Check the service is running."}`);
        } finally {
            setLoading(false);
        }
    });
})();
