
/*
 * ALWAYS TUTOR 2.0
 * Main Website Controller
 */

document.addEventListener("DOMContentLoaded", () => {

  // ======================================
  // CURRENT YEAR
  // ======================================

  const yearElement =
    document.getElementById("currentYear");

  if (yearElement) {
    yearElement.textContent =
      new Date().getFullYear();
  }


  // ======================================
  // MOBILE NAVIGATION
  // ======================================

  const menuToggle =
    document.getElementById("menuToggle");

  const navLinks =
    document.getElementById("navLinks");

  if (menuToggle && navLinks) {

    menuToggle.addEventListener("click", () => {

      const isOpen =
        navLinks.classList.toggle("open");

      menuToggle.setAttribute(
        "aria-expanded",
        String(isOpen)
      );

      menuToggle.setAttribute(
        "aria-label",
        isOpen
          ? "Close navigation"
          : "Open navigation"
      );

    });


    // Close navigation after clicking a link.

    navLinks.querySelectorAll("a").forEach(link => {

      link.addEventListener("click", () => {

        navLinks.classList.remove("open");

        menuToggle.setAttribute(
          "aria-expanded",
          "false"
        );

        menuToggle.setAttribute(
          "aria-label",
          "Open navigation"
        );

      });

    });


    // Close navigation when clicking outside.

    document.addEventListener("click", event => {

      if (
        !navLinks.contains(event.target) &&
        !menuToggle.contains(event.target)
      ) {

        navLinks.classList.remove("open");

        menuToggle.setAttribute(
          "aria-expanded",
          "false"
        );

      }

    });

  }


  // ======================================
  // ACTIVE NAVIGATION LINKS
  // ======================================

  const navItems =
    document.querySelectorAll(
      ".nav-links .nav-link"
    );

  navItems.forEach(link => {

    link.addEventListener("click", () => {

      navItems.forEach(item => {
        item.classList.remove("active");
      });

      link.classList.add("active");

    });

  });

});
