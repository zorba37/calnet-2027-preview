(() => {
  const C = window.CONFIG;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const demoMode = !C.scriptUrl;
  const flags = { isDraft: C.isDraft, dateConfirmed: C.dateConfirmed, demoMode };

  const allLectures = C.sessions.flatMap((s) => s.lectures);
  
  // ── 글자 채우기 ──
  const computed = {
    statLectures: `${new Set(allLectures.map((l) => l.title)).size}개`,
    lectureLead: `오후 주제 강의 시간마다 하나씩 골라 듣습니다.`,
  };
  $$("[data-bind]").forEach((el) => {
    const k = el.dataset.bind;
    const v = computed[k] ?? C[k] ?? "";
    if (k.endsWith("Html")) el.innerHTML = v; else el.textContent = v;
  });
  $$("[data-show-if]").forEach((el) => { if (!flags[el.dataset.showIf]) el.remove(); });

  // ── 일정: 한 화면 시간표 ──
  const sessionById = Object.fromEntries(C.sessions.map((s) => [s.id, s]));
  const ttEl = $('[data-render="timeline"]');
  {
    ttEl.innerHTML = C.timeline.map((t) => {
      const s = t.session && sessionById[t.session];
      const desc = t.desc || (s ? `선택강의 · ${s.lectures.length}개 중 택1` : "");
      const cls = s ? "tt-row is-elective" : t.main ? "tt-row is-main" : "tt-row";
      const inner = `<time>${esc(t.time)}</time><b>${esc(t.title)}</b><span>${esc(desc)}</span>${s ? `<i class="tt-more">강의 보기 ›</i>` : ""}`;
      return s ? `<button type="button" class="${cls}" data-open-session="${esc(s.id)}">${inner}</button>`
               : `<div class="${cls}">${inner}</div>`;
    }).join("");
  }

  // ── 주제 특강 · 특별 공연 ──
  const initial = (name) => esc(String(name).trim().charAt(0));
  const face = (p, cls = "avatar") => p.photo
    ? `<img class="${cls} avatar--photo" src="${esc(p.photo)}" alt="${esc(p.name)}" />`
    : `<div class="${cls}">${initial(p.name)}</div>`;
  $('[data-render="speakers"]').innerHTML = C.speakers.map((s, i) => `
    <article class="speaker${i === 0 ? " speaker--main" : ""}">
      ${face(s)}
      <div class="speaker__txt">
        <span class="speaker__role">${esc(s.role)}</span>
        <h3>${esc(s.name)}</h3>
        <p class="speaker__church">${esc(s.church)}</p>
        <p class="speaker__title">${esc(s.title)}</p>
      </div>
    </article>`).join("");

  // ── 선택강의: 탭 + 간단 목록 ──
  const tabsEl = $('[data-render="tabs"]');
  const listEl = $('[data-render="lectures"]');
  tabsEl.innerHTML = C.sessions.map((s, i) => `
    <button type="button" class="tab" role="tab" aria-selected="${i === 0}" data-i="${i}">
      ${esc(s.label)}<small>${esc(s.time)}</small>
    </button>`).join("");
  const showSession = (i) => {
    $$(".tab", tabsEl).forEach((b) => b.setAttribute("aria-selected", b.dataset.i == i));
    const s = C.sessions[i];
    listEl.innerHTML = s.lectures.map((l) => `
      <li><button type="button" class="lec-row" data-tag="${esc(l.tag)}" data-open-lecture="${esc(s.id)}:${esc(l.id)}">
        <span class="lec-row__code">${esc(l.id)}</span>
        <span class="lec-row__main"><b>${esc(l.title)}</b><small>${esc(l.speaker)} · ${esc(l.church)}</small></span>
        <span class="lec-row__go" aria-hidden="true">›</span>
      </button></li>`).join("");
  };
  tabsEl.addEventListener("click", (e) => { const b = e.target.closest(".tab"); if (b) showSession(+b.dataset.i); });
  showSession(0);

  // ── 팝업 (시간표의 '강의 보기', 강의 목록 누르기) ──
  const sheet = $("#sheet");
  const lectureCard = (l) => `
    <article class="lecture" data-tag="${esc(l.tag)}">
      <div class="lecture__top"><span class="tag">${esc(l.tag)}</span><span class="lecture__code">${esc(l.id)}</span></div>
      <h4>${esc(l.title)}</h4>
      <p>${esc(l.desc)}</p>
      <div class="lecture__by">${face({ name: l.speaker, photo: l.photo })}<div><b>${esc(l.speaker)}</b><span>${esc(l.church)}</span></div></div>
    </article>`;
  const openSheet = (title, html) => {
    $("#sheetTitle").innerHTML = title;
    $("#sheetBody").innerHTML = html;
    $("#sheetBody").scrollTop = 0;
    if (typeof sheet.showModal === "function") sheet.showModal(); else sheet.setAttribute("open", "");
    document.body.classList.add("is-locked");
  };
  const closeSheet = () => { if (sheet.open) sheet.close ? sheet.close() : sheet.removeAttribute("open"); };
  sheet.addEventListener("close", () => document.body.classList.remove("is-locked"));
  sheet.addEventListener("click", (e) => { if (e.target === sheet || e.target.closest("[data-close]")) closeSheet(); });
  document.addEventListener("click", (e) => {
    const sBtn = e.target.closest("[data-open-session]");
    if (sBtn) {
      const s = sessionById[sBtn.dataset.openSession];
      openSheet(`${esc(s.label)} <small>${esc(s.time)}</small>`, `<div class="sheet__grid">${s.lectures.map(lectureCard).join("")}</div>`);
      return;
    }
    const lBtn = e.target.closest("[data-open-lecture]");
    if (lBtn) {
      const [sid, lid] = lBtn.dataset.openLecture.split(":");
      const s = sessionById[sid];
      const l = s.lectures.find((x) => x.id === lid);
      openSheet(`${esc(s.label)} <small>${esc(s.time)}</small>`, lectureCard(l));
    }
  });

  // ── 안내 / FAQ ──
  $('[data-render="info"]').innerHTML = C.info.map((it) => `
    <div class="info-item"><span class="ico">${it.icon}</span><h3>${esc(it.title)}</h3><p>${esc(C[it.key])}</p></div>`).join("");
  $('[data-render="faq"]').innerHTML = C.faq.map((f) => `
    <details><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join("");

  // ── 카운트다운 (날짜 확정 시) ──
  if (C.dateConfirmed) {
    const target = new Date(C.eventStart).getTime();
    const tick = () => {
      const d = Math.max(0, target - Date.now());
      $('[data-cd="d"]').textContent = Math.floor(d / 864e5);
      $('[data-cd="h"]').textContent = Math.floor((d % 864e5) / 36e5);
      $('[data-cd="m"]').textContent = Math.floor((d % 36e5) / 6e4);
    };
    tick(); setInterval(tick, 30000);
  }


  // ── 이미지 페이지: 첫 화면 · 하루 일정 · 주제 특강 ──
  // 이미지 아래쪽 빈자리에 버튼을 올립니다. (bottom: 이미지 높이 대비 %)
  const imageButtons = {
    home: `<a href="#apply" class="btn btn--red btn--lg">교회 단체 신청하기</a>
           <a href="#lectures" class="btn btn--glass btn--lg">선택강의 보기</a>`,
    program: C.sessions.map((s) => `<button type="button" class="btn btn--glass" data-open-session="${esc(s.id)}">${esc(s.label)} 강의 보기</button>`).join(""),
    speakers: `<a href="#lectures" class="img-page__next">아래로 넘기면 선택강의 ⌄</a>`,
  };
  Object.entries(C.pageImages || {}).forEach(([id, img]) => {
    const sec = document.getElementById(id);
    if (!sec || !img || !img.src) return;
    sec.classList.add("img-page");
    if (img.bg) sec.style.backgroundImage = `url("${img.bg}")`;
    const hint = sec.querySelector(".scroll-hint");
    sec.innerHTML = `
      <div class="img-page__frame">
        <img src="${esc(img.src)}" alt="${esc(img.alt || "")}" decoding="async" ${id === "home" ? 'fetchpriority="high"' : 'loading="lazy"'} />
        <div class="img-page__cta img-page__cta--${esc(id)}">${imageButtons[id] || ""}</div>
      </div>`;
    if (hint) sec.appendChild(hint);
  });

  // ── 모바일: 페이지 점 + 들어올 때 애니메이션 ──
  const pages = $$(".hero, .section");
  const pager = $("#pager");
  const names = { home: "처음", about: "소개", program: "하루 일정", speakers: "주제 특강", lectures: "선택강의", apply: "참가 신청", info: "참가 안내" };
  pager.innerHTML = pages.map((p) => `<a href="#${p.id}" aria-label="${esc(names[p.id] || p.id)}"></a>`).join("");
  const dots = $$("a", pager);
  const setIndexes = (root) => ["tt-row", "lec-row", "speaker"].forEach((c) => $$("." + c, root).forEach((el, i) => el.style.setProperty("--i", i)));
  document.documentElement.classList.add("js-reveal");
  const banner = $(".draft-banner");
  const setBanner = () => banner && document.documentElement.style.setProperty("--banner-h", banner.offsetHeight + "px");
  setBanner(); addEventListener("resize", setBanner);
  pages.forEach((p) => { if (p.id !== "home") p.classList.add("reveal"); setIndexes(p); });
  const pageIo = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (en.isIntersecting) {
        en.target.classList.add("is-in");
        dots.forEach((d, i) => d.setAttribute("aria-current", pages[i] === en.target));
        pager.classList.toggle("is-hidden", en.target.id === "apply");
      }
    });
  }, { threshold: 0, rootMargin: "-45% 0px -45% 0px" }); // 화면 가운데를 지나는 페이지
  pages.forEach((p) => pageIo.observe(p));
  // 강의 탭을 바꾸면 새 목록에도 순서 번호
  tabsEl.addEventListener("click", () => setIndexes($("#lectures")));

  // ── 떠 있는 신청 버튼: 첫 화면과 신청서 구역에서는 숨김 ──
  const fab = $(".fab");
  const hidingZones = new Set();
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => en.isIntersecting ? hidingZones.add(en.target) : hidingZones.delete(en.target));
    fab.classList.toggle("is-hidden", hidingZones.size > 0);
  }, { threshold: 0.05 });
  [".hero", ".img-page", "#apply", ".footer"].forEach((sel) => $$(sel).forEach((el) => io.observe(el)));

  // ── 신청서 ──
  const form = $("#applyForm");
  const countsEl = $("#sessionPages");
  const opt = (v, label = v) => `<option value="${esc(v)}">${esc(label)}</option>`;
  $('[data-render="roles"]').innerHTML = opt("", "선택") + C.roles.map((r) => opt(r)).join("");
  $('[data-render="regions"]').innerHTML = opt("", "선택") + C.regions.map((r) => opt(r)).join("");

  // 주제 강의마다 한 페이지: 강의별 인원 입력
  const totalBlock = `
    <label class="field field--total">
      <span>우리 교회 총 참가 인원 <i>*</i></span>
      <div class="total-input">
        <input name="total" type="number" inputmode="numeric" min="1" max="999" placeholder="0" required />
        <b>명</b>
      </div>
    </label>`;
  countsEl.innerHTML = C.sessions.map((s, i) => `
    <div class="form-page" id="apply-${esc(s.id)}">
      <fieldset class="card">
        <legend class="card__title"><span class="step">${i + 2}</span>${esc(s.label)} <small class="card__time">${esc(s.time)}</small></legend>
        ${i === 0 ? totalBlock : `<p class="total-echo">우리 교회 총 참가 인원 <b data-total-echo>0</b>명</p>`}
        <p class="hint">강의별로 몇 명이 들을지 적어 주세요. 남는 인원은 자동으로 <b>미정</b>이 됩니다.</p>
        <div class="sc" data-sid="${esc(s.id)}">
          <div class="sc__head"><h4>강의별 인원</h4><span class="sc__status" data-status></span></div>
          <ul class="sc__list">
            ${s.lectures.map((l) => `
            <li class="sc__row">
              <button type="button" class="sc__title" data-open-lecture="${esc(s.id)}:${esc(l.id)}" title="강의 설명 보기">
                <span class="sc__code">${esc(l.id)}</span><span><b>${esc(l.title)}</b><small>${esc(l.speaker)}</small></span>
              </button>
              <div class="stepper">
                <button type="button" data-step="-1" aria-label="${esc(l.title)} 한 명 빼기">−</button>
                <input type="number" inputmode="numeric" min="0" max="999" value="" placeholder="0" data-lecture="${esc(l.id)}" aria-label="${esc(l.title)} 인원" />
                <button type="button" data-step="1" aria-label="${esc(l.title)} 한 명 더하기">+</button>
              </div>
            </li>`).join("")}
            <li class="sc__row sc__row--undecided"><span class="sc__title"><span class="sc__code">?</span><span><b>미정</b><small>자동 계산</small></span></span><output data-undecided>0</output></li>
          </ul>
        </div>
      </fieldset>
      <p class="page-next">${i < C.sessions.length - 1 ? `아래로 넘기면 ${esc(C.sessions[i + 1].label)} ⌄` : "아래로 넘기면 확인 후 제출 ⌄"}</p>
    </div>`).join("");
  $("[data-confirm-step]").textContent = C.sessions.length + 2;

  const num = (v) => { const n = parseInt(v, 10); return Number.isFinite(n) && n > 0 ? n : 0; };
  const total = () => num(form.total.value);
  function collectCounts() {
    return C.sessions.map((s) => {
      const box = $(`.sc[data-sid="${s.id}"]`);
      const counts = s.lectures.map((l) => ({ id: l.id, title: l.title, speaker: l.speaker, n: num($(`[data-lecture="${l.id}"]`, box).value) }));
      const assigned = counts.reduce((a, c) => a + c.n, 0);
      return { id: s.id, label: s.label, counts, assigned, undecided: Math.max(0, total() - assigned), over: assigned > total(), box };
    });
  }

  countsEl.addEventListener("click", (e) => {
    const b = e.target.closest("[data-step]"); if (!b) return;
    const input = $("input", b.parentElement);
    input.value = Math.max(0, num(input.value) + +b.dataset.step) || "";
    updateSummary();
  });
  countsEl.addEventListener("input", updateSummary);
  form.total.addEventListener("input", updateSummary);
  form.church.addEventListener("input", updateSummary);

  function updateSummary() {
    const t = total();
    const data = collectCounts();
    $$("[data-total-echo]").forEach((el) => (el.textContent = t));
    data.forEach((d) => {
      $("[data-undecided]", d.box).textContent = d.over ? 0 : d.undecided;
      const st = $("[data-status]", d.box);
      st.className = "sc__status" + (d.over ? " is-over" : t && d.undecided === 0 ? " is-ok" : "");
      st.textContent = !t ? "총 인원을 먼저 적어 주세요"
        : d.over ? `총 인원보다 ${d.assigned - t}명 많습니다`
        : `${d.assigned} / ${t}명 배정`;
    });
    const church = form.church.value.trim() || "○○교회";
    const head = t ? `${church} 총 ${t}명` : `${church} · 총 참가 인원을 적어 주세요`;
    const cols = data.map((d) => {
      const items = d.counts.filter((c) => c.n).map((c) => `<li>${esc(c.id)}. ${esc(c.title)}: <b>${c.n}명</b></li>`).join("")
        + (t && !d.over && d.undecided ? `<li>미정: <b>${d.undecided}명</b></li>` : "");
      const warn = d.over ? `<li class="summary__warn">총 인원보다 ${d.assigned - t}명 많습니다. 고쳐 주세요.</li>` : "";
      return `<div><h4>${esc(d.label)}</h4><ul>${items || "<li>-</li>"}${warn}</ul></div>`;
    }).join("");
    $("#summary").innerHTML = `<p class="summary__headline">${esc(head)}</p><div class="summary__cols">${cols}</div>`;
  }
  updateSummary();

  // ── 검사와 제출 ──
  const errEl = $("#formError");
  const phoneOk = (v) => /^0\d{1,2}-?\d{3,4}-?\d{4}$/.test(v.replace(/\s/g, ""));

  function validate() {
    $$(".is-invalid", form).forEach((el) => el.classList.remove("is-invalid"));
    const bad = [];
    ["church", "region", "repName", "repRole", "repPhone"].forEach((n) => { if (!form[n].value.trim()) bad.push(form[n]); });
    if (form.repPhone.value.trim() && !phoneOk(form.repPhone.value)) bad.push(form.repPhone);
    if (form.repEmail.value && !form.repEmail.checkValidity()) bad.push(form.repEmail);
    if (!total()) bad.push(form.total);
    bad.forEach((el) => el.classList.add("is-invalid"));
    if (bad.length) { bad[0].focus(); return bad[0] === form.total ? "총 참가 인원을 적어 주세요." : "빨간 칸을 확인해 주세요."; }
    const over = collectCounts().find((d) => d.over);
    if (over) { $$("input", over.box).forEach((i) => num(i.value) && i.classList.add("is-invalid")); over.box.scrollIntoView({ behavior: "smooth", block: "center" }); return `${over.label}의 강의별 인원 합계가 총 인원(${total()}명)보다 많습니다.`; }
    if (!form.consent.checked) { form.consent.focus(); return "개인정보 수집·이용에 동의해 주세요."; }
    return "";
  }

  const makeId = () => {
    const d = new Date();
    const p = (n) => String(n).padStart(2, "0");
    return `CN${p(d.getMonth() + 1)}${p(d.getDate())}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
  };

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const msg = validate();
    errEl.textContent = msg;
    if (msg) return;

    const t = total();
    const payload = {
      id: makeId(),
      submittedAt: new Date().toISOString(),
      church: form.church.value.trim(),
      region: form.region.value,
      rep: { name: form.repName.value.trim(), role: form.repRole.value, phone: form.repPhone.value.trim(), email: form.repEmail.value.trim() },
      total: t,
      // 시간대마다 강의별 인원 (0명인 강의는 빼고, 미정 포함)
      sessions: collectCounts().map((d) => ({
        id: d.id, label: d.label, undecided: d.undecided,
        lectures: d.counts.filter((c) => c.n).map(({ id, title, speaker, n }) => ({ id, title, speaker, n })),
      })),
      memo: form.memo.value.trim(),
    };

    const btn = $("#submitBtn");
    btn.disabled = true; btn.textContent = "보내는 중…";
    try {
      if (demoMode) {
        const all = JSON.parse(localStorage.getItem("calnet-demo") || "[]");
        all.push(payload); localStorage.setItem("calnet-demo", JSON.stringify(all));
        await new Promise((r) => setTimeout(r, 500));
      } else {
        // text/plain으로 보내야 Apps Script가 CORS 사전요청 없이 받습니다
        const res = await fetch(C.scriptUrl, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(payload) });
        const out = await res.json().catch(() => ({}));
        if (!res.ok || out.ok === false) throw new Error(out.error || res.status);
      }
      $("#doneText").textContent = `${payload.church} 총 ${t}명(대표 ${payload.rep.name})의 신청을 받았습니다.` + (demoMode ? " (시험 모드: 실제 접수 아님)" : "");
      $("#doneId").textContent = payload.id;
      form.hidden = true; $("#done").hidden = false;
      $("#apply").scrollIntoView({ behavior: "smooth" });
    } catch (err) {
      errEl.textContent = "제출하지 못했습니다. 잠시 뒤 다시 시도하거나 문의처로 연락해 주세요. (" + err.message + ")";
    } finally {
      btn.disabled = false; btn.textContent = "신청서 제출";
    }
  });

  $("#again").addEventListener("click", () => {
    form.reset(); updateSummary();
    form.hidden = false; $("#done").hidden = true; errEl.textContent = "";
  });
})();
