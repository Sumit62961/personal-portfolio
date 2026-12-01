/*! Sumit Kumar Paul · Portfolio · © 2026 · https://sumit-kumar-paul.netlify.app */
// ─────────────────────────────────────
// PORTFOLIO — script.js
// ─────────────────────────────────────

document.addEventListener("DOMContentLoaded", () => {

  // ── THEME TOGGLE ──────────────────
  // Persists preference in localStorage.
  // On first visit respects OS light/dark preference.
  const themeToggles = document.querySelectorAll(".theme-toggle");
  const root        = document.documentElement;

  const applyTheme = (theme) => {
    root.setAttribute("data-theme", theme);
    localStorage.setItem("theme", theme);
    // Update theme-color meta so browser chrome matches
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute("content", theme === "light" ? "#f4f4fb" : "#030308");
    }
    themeToggles.forEach(btn => btn.setAttribute(
      "aria-label",
      theme === "light" ? "Switch to dark mode" : "Switch to light mode"
    ));
  };

  const saved  = localStorage.getItem("theme");
  const prefer = window.matchMedia("(prefers-color-scheme:light)").matches
    ? "light" : "dark";
  applyTheme(saved ?? prefer);

  themeToggles.forEach(btn => btn.addEventListener("click", () => {
    const current = root.getAttribute("data-theme") ?? "dark";
    applyTheme(current === "dark" ? "light" : "dark");
  }));

  // ── ELEMENT REFERENCES ────────────
  const navbar      = document.getElementById("navbar");
  const menuToggle  = document.getElementById("menu-toggle");
  const navLinks    = document.querySelector(".nav-links");
  const progressBar = document.querySelector(".scroll-progress");
  const typingEl    = document.querySelector(".hero-typing");
  const yearEl      = document.getElementById("year");
  const sections    = document.querySelectorAll("section");
  const navItems    = document.querySelectorAll(".nav-link");

  // ── REDUCED MOTION ────────────────
  // Live MediaQueryList — updates immediately if the user changes
  // their OS accessibility setting mid-session without a page reload.
  const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  let noMotion = motionQuery.matches;
  motionQuery.addEventListener("change", e => { noMotion = e.matches; });

  // ── MOBILE MENU ───────────────────
  // One setMenu() keeps the drawer, overlay, toggle, ARIA state and scroll
  // lock in sync. The drawer is visibility:hidden while closed, so its links
  // are neither focusable nor announced.
  const menuOverlay = document.getElementById("menu-overlay");
  const desktopMq   = window.matchMedia("(min-width:1001px)");
  const isMenuOpen  = () => !!navLinks?.classList.contains("active");

  const setMenu = (open, { restoreFocus = true } = {}) => {
    navLinks?.classList.toggle("active", open);
    document.documentElement.classList.toggle("menu-open", open);
    menuOverlay?.classList.toggle("active", open);
    menuToggle?.classList.toggle("open", open);
    menuToggle?.setAttribute("aria-expanded", String(open));
    menuToggle?.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    document.body.style.overflow = open ? "hidden" : "";
    if (open) navLinks?.querySelector("a")?.focus();
    else if (restoreFocus) menuToggle?.focus();
  };
  const closeMenu = opts => { if (isMenuOpen()) setMenu(false, opts); };

  menuToggle?.addEventListener("click", () => setMenu(!isMenuOpen()));
  menuOverlay?.addEventListener("click", () => closeMenu());

  // Choosing a destination closes the drawer without stealing focus from it.
  navLinks?.querySelectorAll("a").forEach(a =>
    a.addEventListener("click", () => closeMenu({ restoreFocus: false }))
  );

  // Clicking anything outside the drawer / toggle (e.g. the logo) closes it.
  document.addEventListener("click", e => {
    if (isMenuOpen() && !navLinks.contains(e.target) && !menuToggle?.contains(e.target)) {
      closeMenu({ restoreFocus: false });
    }
  });

  // Escape closes; Tab is trapped in drawer + close button (WCAG 2.1.2).
  document.addEventListener("keydown", e => {
    if (!isMenuOpen()) return;
    if (e.key === "Escape") { closeMenu(); return; }
    if (e.key !== "Tab") return;
    const items = [...navLinks.querySelectorAll("a[href], button")];
    if (menuToggle) items.push(menuToggle);
    if (!items.length) return;
    e.preventDefault();
    const i    = items.indexOf(document.activeElement);
    const next = e.shiftKey
      ? (i <= 0 ? items.length - 1 : i - 1)
      : (i === items.length - 1 ? 0 : i + 1);
    items[next].focus();
  });

  // Swipe right on the drawer to dismiss it.
  let swipeX = 0, swipeY = 0;
  navLinks?.addEventListener("touchstart", e => {
    swipeX = e.touches[0].clientX; swipeY = e.touches[0].clientY;
  }, { passive: true });
  navLinks?.addEventListener("touchend", e => {
    const dx = e.changedTouches[0].clientX - swipeX;
    const dy = e.changedTouches[0].clientY - swipeY;
    if (dx > 70 && Math.abs(dy) < 60) closeMenu();
  }, { passive: true });

  // Rotating / resizing to desktop width must not leave the page scroll-locked.
  desktopMq.addEventListener("change", e => { if (e.matches) closeMenu({ restoreFocus: false }); });

  // ── SCROLL HANDLER ────────────────
  // rAF-throttled to fire at most once per animation frame.
  let ticking = false;

  // Section offsets, measured from a ResizeObserver (see below) so they stay
  // correct when the web font swaps in or images load. Caching them means zero
  // layout reads while scrolling.
  let sectionTops = [];

  const cacheSectionTops = () => {
    sectionTops = Array.from(sections).map(s => ({
      id:  s.id,
      top: s.getBoundingClientRect().top + window.scrollY,
    }));
  };

  const getActiveSection = () => {
    const navH = navbar?.offsetHeight ?? 66;

    // Use the vertical midpoint of the visible viewport (below the navbar)
    // as the trigger point. A section becomes active when its top edge
    // has scrolled past this midpoint — meaning the user is genuinely
    // reading that section, not just peeking at its heading.
    const viewportMid = window.scrollY + navH + (window.innerHeight - navH) / 2;

    let current = "";
    sectionTops.forEach(({ id, top }) => {
      if (viewportMid >= top) current = id;
    });

    // At the very bottom of the page the last section may never reach
    // the midpoint trigger, so force it active when fully scrolled down.
    const scrolled = window.scrollY + window.innerHeight;
    const total    = document.documentElement.scrollHeight;
    if (scrolled >= total - 2) {
      current = sectionTops[sectionTops.length - 1]?.id ?? current;
    }

    // If nothing matched (user is above all sections) default to first.
    if (!current && sectionTops.length) current = sectionTops[0].id;

    return current;
  };

  const onScroll = () => {
    const scrollY = window.scrollY;
    const docH    = document.documentElement;

    // Scroll progress bar.
    if (progressBar) {
      const max = docH.scrollHeight - docH.clientHeight;
      progressBar.style.width = max > 0
        ? `${((scrollY / max) * 100).toFixed(1)}%`
        : "0%";
    }

    // Navbar becomes opaque after the user scrolls past the hero.
    navbar?.classList.toggle("scrolled", scrollY > 60);

    // Active nav link highlight.
    const current = getActiveSection();
    if (current) navItems.forEach(a =>
      a.classList.toggle("active-link", a.getAttribute("href") === `#${current}`)
    );
  };

  window.addEventListener("scroll", () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { onScroll(); ticking = false; });
  }, { passive: true });

  // (Re)measure section offsets from a ResizeObserver. It reports after layout,
  // so reading positions never forces a reflow at load, and it fires again
  // whenever the document changes size (web-font swap, images, rotation,
  // resize). Its first callback also sets the initial scroll state.
  const remeasure = () => { cacheSectionTops(); onScroll(); };
  if ("ResizeObserver" in window) {
    new ResizeObserver(remeasure).observe(document.body);
  } else {
    window.addEventListener("load", remeasure);
    window.addEventListener("resize", remeasure, { passive: true });
  }

  // ── SMOOTH SCROLL ─────────────────
  // Wrapped in try/catch because querySelector throws on invalid
  // CSS selectors — any href with special characters would crash
  // without this guard.
  document.querySelectorAll('a[href^="#"]').forEach(a => {
    a.addEventListener("click", function (e) {
      const href = this.getAttribute("href");
      if (!href || href === "#") return;
      let target;
      try { target = document.querySelector(href); } catch { return; }
      if (!target) return;
      e.preventDefault();
      window.scrollTo({
        top: target.getBoundingClientRect().top + window.scrollY
             - (navbar?.offsetHeight ?? 66),
        behavior: noMotion ? "instant" : "smooth",
      });
    });
  });

  // ── TYPING EFFECT ─────────────────
  // Cycles through role words with a typewriter animation.
  // The blinking cursor is handled entirely by CSS ::after on
  // .hero-typing — textContent overwrites are safe, no child
  // nodes should ever be added to this element.
  if (typingEl) {
    if (!noMotion) {
      const words = [
        "Data Scientist",
        "Machine Learning Engineer",
        "Python Developer",
        "Data Analyst",
      ];
      let wi = 0, ci = 0, deleting = false;
      let typingTimer;
      let isRunning = false; // guard against duplicate timer chains

      const tick = () => {
        isRunning = true;
        const w = words[wi];
        ci += deleting ? -1 : 1;
        typingEl.textContent = w.slice(0, ci);

        // Typing:   125–175ms/char with jitter — feels human, not robotic.
        // Deleting: 70–95ms/char — visibly faster than typing.
        // End pause: 2400ms — enough time to read the longest phrase.
        // Gap pause: 650ms — clear breath before the next word begins.
        let delay = deleting
          ? 70  + Math.random() * 25
          : 125 + Math.random() * 50;

        if (!deleting && ci === w.length) {
          delay    = 2400;
          deleting = true;
        } else if (deleting && ci === 0) {
          deleting = false;
          wi       = (wi + 1) % words.length;
          delay    = 650;
        }

        typingTimer = setTimeout(tick, delay);
      };

      tick();

      // Pause the animation when the tab is hidden to avoid
      // running timers in background tabs. Resume when visible,
      // but only if no timer chain is already running.
      document.addEventListener("visibilitychange", () => {
        if (document.hidden) {
          clearTimeout(typingTimer);
          isRunning = false;
        } else if (!isRunning && document.contains(typingEl)) {
          tick();
        }
      });

    } else {
      // Reduced motion: show a static label, hide the blinking cursor
      // by adding a class that sets ::after content to empty string.
      typingEl.textContent = "Data Scientist";
      typingEl.classList.add("typing-static");
    }
  }

  // ── SCROLL REVEAL ─────────────────
  // IntersectionObserver reveals elements as they enter the viewport. Grid cards
  // that become visible in the same batch are staggered by their order in that
  // batch, which needs no layout reads. With reduced motion (or no IO support)
  // everything is shown immediately.
  const hiddenEls = document.querySelectorAll(".hidden");
  const STAGGERED = ".skill-grid > .hidden, .proj-grid > .hidden, .learn-grid > .hidden, .value-grid > .hidden";
  let revealedCount = 0;

  if (!noMotion && "IntersectionObserver" in window) {
    const io = new IntersectionObserver(
      entries => {
        let batchIndex = 0;
        entries.forEach(en => {
          if (!en.isIntersecting) return;
          const el    = en.target;
          const delay = el.matches(STAGGERED) ? batchIndex++ * 55 : 0;
          if (delay) el.style.transitionDelay = `${delay}ms`;
          el.classList.add("show");
          // After the fade-in finishes, drop the reveal classes. Left on, .hidden's
          // transition list overrides each card's own (hover shadows/borders snapped,
          // tilt lagged) and every card + section keeps a permanent blur(0) filter layer.
          setTimeout(() => { el.style.transitionDelay = ""; el.classList.remove("hidden", "show"); }, delay + 900);
          io.unobserve(el);
          if (++revealedCount >= hiddenEls.length) io.disconnect();
        });
      },
      { threshold: 0.07, rootMargin: "0px 0px -36px 0px" }
    );
    hiddenEls.forEach(el => io.observe(el));
  } else {
    hiddenEls.forEach(el => el.classList.remove("hidden"));
  }

  // ── IMAGE FALLBACKS ───────────────
  // Replaces inline onerror="" handlers (blocked by the Content-Security-Policy)
  // and the old external placeholder service. A project image that fails to load
  // gets a styled "coming soon" panel; the hero photo falls back to the monogram.
  document.querySelectorAll("img[data-fallback]").forEach(img => {
    const apply = () => {
      img.style.display = "none";
      if (img.closest(".photo-circle")) img.closest(".photo-circle").classList.add("photo-fallback");
      else img.closest(".proj-img")?.classList.add("img-missing");
    };
    if (img.complete && img.naturalWidth === 0 && img.loading !== "lazy") apply();
    else img.addEventListener("error", apply, { once: true });
  });

  // ── MARQUEE PAUSE ─────────────────
  // Pauses the scrolling tech strip on hover (desktop) and on touch
  // (mobile) so users can read individual items comfortably.
  const marqueeTrack = document.querySelector(".marquee-track");
  const marqueeWrap  = document.querySelector(".marquee");

  if (marqueeTrack && marqueeWrap && !noMotion) {
    const pause  = () => marqueeTrack.style.animationPlayState = "paused";
    const resume = () => marqueeTrack.style.animationPlayState = "running";

    marqueeWrap.addEventListener("mouseenter",  pause);
    marqueeWrap.addEventListener("mouseleave",  resume);
    marqueeWrap.addEventListener("touchstart",  pause,  { passive: true });
    marqueeWrap.addEventListener("touchend",    resume, { passive: true });
    marqueeWrap.addEventListener("touchcancel", resume, { passive: true });
  }

  // ── 3D CARD TILT ──────────────────
  // The pointer position is written to CSS variables (--rx --ry --mx --my);
  // the stylesheet composes them into the hover transform together with the
  // lift, so the two never fight over `transform`. rAF-throttled, fine-pointer
  // devices only, skipped entirely for reduced motion.
  const finePointer = window.matchMedia("(hover:hover) and (pointer:fine)").matches;

  if (!noMotion && finePointer) {
    const MAX_TILT = 6; // degrees

    document.querySelectorAll(".sk, .proj, .lc").forEach(card => {
      let frame = 0;

      card.addEventListener("pointermove", e => {
        if (frame) return;
        frame = requestAnimationFrame(() => {
          frame = 0;
          const r  = card.getBoundingClientRect();
          const px = (e.clientX - r.left) / r.width;
          const py = (e.clientY - r.top)  / r.height;
          card.style.setProperty("--ry", `${((px - 0.5) * 2 * MAX_TILT).toFixed(2)}deg`);
          card.style.setProperty("--rx", `${((0.5 - py) * 2 * MAX_TILT).toFixed(2)}deg`);
          card.style.setProperty("--mx", `${(px * 100).toFixed(1)}%`);
          card.style.setProperty("--my", `${(py * 100).toFixed(1)}%`);
        });
      }, { passive: true });

      card.addEventListener("pointerleave", () => {
        cancelAnimationFrame(frame);
        frame = 0;
        ["--rx", "--ry", "--mx", "--my"].forEach(p => card.style.removeProperty(p));
      });
    });

    // ── HERO PARALLAX ──
    // Uses the individual `translate` property: the orbs already animate
    // `transform`, and a running animation would override an inline transform.
    const hero   = document.querySelector(".hero");
    const layers = [
      [document.querySelector(".orb1"),       30,  20],
      [document.querySelector(".orb2"),      -20, -15],
      [document.querySelector(".hero-photo"), -8,  -6],
    ];
    let heroFrame = 0;

    hero?.addEventListener("pointermove", e => {
      if (heroFrame) return;
      heroFrame = requestAnimationFrame(() => {
        heroFrame = 0;
        const r = hero.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width  - 0.5;
        const y = (e.clientY - r.top)  / r.height - 0.5;
        layers.forEach(([el, dx, dy]) => {
          if (el) el.style.translate = `${(x * dx * 2).toFixed(1)}px ${(y * dy * 2).toFixed(1)}px`;
        });
      });
    }, { passive: true });

    hero?.addEventListener("pointerleave", () => {
      cancelAnimationFrame(heroFrame);
      heroFrame = 0;
      layers.forEach(([el]) => el && el.style.removeProperty("translate"));
    });
  }

  // ── FOOTER YEAR ───────────────────
  if (yearEl) yearEl.textContent = new Date().getFullYear();

});
