 import { useState, useEffect } from "react";
 import { Link, useNavigate } from "react-router-dom";
 import { motion, AnimatePresence, MotionConfig } from "framer-motion";
import {
  Menu as MenuIcon,
  X,
  ArrowRight,
  CheckCircle2,
  Clock,
  Soup,
  ChevronRight,
  ShoppingBag,
  Users,
  ChefHat,
  Smartphone,
  QrCode,
} from "lucide-react";
import "./Home.css";


const NAV_LINKS = [
  { label: "Platform", href: "#menu" },
  { label: "How it works", href: "#how" },
  { label: "Features", href: "#features" },
  { label: "Become a partner", href: "#partner" },
];

const TICKET_ITEMS = [
  { name: "Menu item", qty: "x1", price: "ETB 120.00" },
  { name: "Additional item", qty: "x2", price: "ETB 160.00" },
  { name: "Drink", qty: "x1", price: "ETB 50.00" },
];

const MARQUEE_ITEMS = [
   "DIGITAL MENUS", "TABLE QR CODES", "DINE-IN ORDERS", "MENU MANAGEMENT",
   "ORDER STATUS", "STAFF WORKFLOWS",
];

const STEPS = [
  {
    num: "01",
     icon: Smartphone,
     title: "Create a restaurant account",
     desc: "Owners register a restaurant and access its management dashboard.",
  },
  {
    num: "02",
     icon: Soup,
     title: "Publish your menu",
     desc: "Add menu items and tables so guests can find the right menu.",
  },
  {
    num: "03",
     icon: QrCode,
     title: "Share a table QR code",
     desc: "Guests scan a restaurant's QR link to open its menu in a browser.",
  },
  {
    num: "04",
     icon: ChefHat,
     title: "Manage dine-in orders",
     desc: "Staff can view orders and update their status in the restaurant workspace.",
  },
];

 const WORKFLOWS = [
   {
     name: "Restaurant menu",
     audience: "For restaurant owners",
     description: "Create and update the menu guests see on the public restaurant page.",
     icon: Soup,
   },
   {
     name: "Table ordering",
     audience: "For guests",
     description: "Open a table menu from its QR link and submit a dine-in order.",
     icon: ShoppingBag,
   },
   {
     name: "Order status",
     audience: "For restaurant teams",
     description: "Review incoming orders and manage their status from staff workflows.",
     icon: CheckCircle2,
   },
];

const FEATURES = [
   { icon: QrCode, title: "Table QR links", desc: "Give guests a browser-based route to a restaurant and its table menu." },
   { icon: Soup, title: "Menu management", desc: "Owners can manage menu items through the restaurant dashboard." },
   { icon: ShoppingBag, title: "Dine-in ordering", desc: "Guests can submit orders using menu items and supported table links." },
   { icon: Clock, title: "Order status", desc: "Customers can check the status of an order; the menu refreshes order information periodically." },
   { icon: Users, title: "Staff workflows", desc: "The app includes staff access and role-specific operational screens." },
   { icon: Smartphone, title: "Browser based", desc: "Guests can open a restaurant menu from a QR link without installing an app." },
];

const PARTNER_BENEFITS = [
   { icon: CheckCircle2, title: "Restaurant account", desc: "Register your restaurant through the existing signup flow." },
   { icon: Soup, title: "Menu tools", desc: "Create and maintain the menu shown to your guests." },
   { icon: QrCode, title: "QR access", desc: "Generate links guests can use to open a restaurant menu." },
   { icon: Users, title: "Operations workspace", desc: "Use the available order, table, and staff workflows." },
];

const FAQS = [
   { q: "What can I do with MenuNova?", a: "Restaurant owners can manage menus, tables, orders, and staff workflows. Guests can view public menus and submit dine-in orders." },
   { q: "How do I register a restaurant?", a: "Use the restaurant registration page to create an owner account and restaurant workspace." },
   { q: "Can guests pay online or order delivery?", a: "Online payment processing and delivery dispatch are not currently provided by this application." },
   { q: "Do guests need to install an app?", a: "No. Public restaurant menus open in a web browser from a shared link or QR code." },
];

/* ---------------------------------------------------------------- */
/* Small building blocks                                             */
/* ---------------------------------------------------------------- */

function AccentDot({ color = "orange" }) {
  const className = color === "orange" ? "accent-dot-orange" : "accent-dot-blue";
  return <span className={`accent-dot ${className}`} aria-hidden="true" />;
}

function SectionEyebrow({ children }) {
  return (
    <div className="section-eyebrow">
      <span className="section-eyebrow-line" aria-hidden="true" />
      <span className="section-eyebrow-text">{children}</span>
    </div>
  );
}

/* ---------------------------------------------------------------- */
/* Main component                                                    */
/* ---------------------------------------------------------------- */

export default function Home() {
  const navigate = useNavigate();
  const [navOpen, setNavOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [activeFaq, setActiveFaq] = useState(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const closeNavigationOnEscape = (event) => {
      if (event.key === "Escape") setNavOpen(false);
    };
    window.addEventListener("keydown", closeNavigationOnEscape);
    return () => window.removeEventListener("keydown", closeNavigationOnEscape);
  }, []);

  const handleGetStarted = () => navigate("/register");

  return (
    <MotionConfig reducedMotion="user">
    <div className="home-container">
      <a className="skip-link" href="#main-content">Skip to content</a>
      {/* ================================================================
          PREMIUM ANIMATED BACKGROUND
         ================================================================ */}
      <div className="home-bg-wrapper" aria-hidden="true">
        {/* Animated Gradient Orbs */}
        <div className="orb orb-1"></div>
        <div className="orb orb-2"></div>
        <div className="orb orb-3"></div>
        <div className="orb orb-4"></div>
       
        {/* Floating Particles */}
        <div className="particles">
          {[...Array(30)].map((_, i) => (
            <div key={i} className={`particle particle-${i % 3}`}></div>
          ))}
        </div>
       
        {/* Glowing Grid */}
        <div className="grid-overlay"></div>
       
        {/* Dark Overlay */}
        <div className="bg-overlay"></div>
      </div>

      {/* ============================== NAVBAR ============================== */}
      <header className={`navbar ${scrolled ? "navbar-scrolled" : ""}`}>
        <div className="navbar-inner">
          <a href="#top" className="logo" aria-label="MenuNova home">
            <div className="logo-icon">
              <span className="logo-text-icon">N</span>
            </div>
            <span className="logo-text">
              <span className="logo-text-dark">Menu</span>
              <span className="logo-text-orange">Nova</span>
            </span>
          </a>

          <nav className="nav-desktop" aria-label="Main navigation">
            {NAV_LINKS.map((link) => (
              <a key={link.label} href={link.href} className="nav-link">
                {link.label}
              </a>
            ))}
          </nav>

          <div className="nav-actions">
            <button type="button" onClick={handleGetStarted} className="nav-order-btn">
              Register your restaurant <ArrowRight className="nav-order-icon" aria-hidden="true" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setNavOpen((v) => !v)}
            className="nav-toggle"
            aria-label={navOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={navOpen}
            aria-controls={navOpen ? "mobile-navigation" : undefined}
          >
            {navOpen ? <X className="nav-toggle-icon" aria-hidden="true" /> : <MenuIcon className="nav-toggle-icon" aria-hidden="true" />}
          </button>
        </div>

        <AnimatePresence>
          {navOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.25 }}
              className="nav-mobile"
              id="mobile-navigation"
            >
              <nav className="nav-mobile-inner" aria-label="Mobile navigation">
                {NAV_LINKS.map((link) => (
                  <a key={link.label} href={link.href} onClick={() => setNavOpen(false)} className="nav-mobile-link">
                    {link.label}
                  </a>
                ))}
                <button type="button" onClick={() => { setNavOpen(false); handleGetStarted(); }} className="nav-mobile-order">
                  Register your restaurant <ArrowRight className="nav-mobile-order-icon" aria-hidden="true" />
                </button>
              </nav>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* ============================== HERO ============================== */}
      <main id="main-content" tabIndex="-1">
      <section id="top" className="hero">
        <div className="hero-inner">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: "easeOut" }}
            className="hero-content"
          >
            <div className="hero-badge">
              <span className="hero-badge-dot">
                <span className="hero-badge-ping" />
                <span className="hero-badge-dot-inner" />
              </span>
              <i className="bi bi-grid text-orange me-1" aria-hidden="true"></i>
              RESTAURANT MENUS · TABLE ORDERS
            </div>

            <h1 className="hero-title">
              Restaurant tools,
              <br />
              <span className="hero-title-highlight">all in one place.</span>
            </h1>

            <p className="hero-subtitle">
              MenuNova helps restaurant teams manage digital menus, table QR
              links, dine-in orders, and staff workflows from a browser-based workspace.
            </p>

            <div className="hero-buttons">
              <button type="button" onClick={handleGetStarted} className="hero-primary-btn">
                Register your restaurant <ArrowRight className="hero-btn-icon" aria-hidden="true" />
              </button>
              <a href="#how" className="hero-secondary-btn">
                See how it works
              </a>
            </div>

          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 30, rotate: -1 }}
            animate={{ opacity: 1, y: 0, rotate: -2 }}
            transition={{ duration: 0.7, ease: "easeOut", delay: 0.15 }}
            className="hero-ticket-wrapper"
          >
            <div className="ticket-tape" />
            <div className="ticket-card">
              <div className="ticket-header">
                <span className="ticket-brand">MENUNOVA</span>
                <span className="ticket-table">EXAMPLE</span>
              </div>
              <div className="ticket-type">
                <i className="bi bi-receipt text-orange me-1" aria-hidden="true"></i> SAMPLE ORDER
              </div>

              <div className="ticket-id">
                <i className="bi bi-info-circle text-blue me-1" aria-hidden="true"></i> ILLUSTRATIVE EXAMPLE
              </div>

              <div className="ticket-items">
                {TICKET_ITEMS.map((item, i) => (
                  <motion.div
                    key={item.name}
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.4, delay: 0.5 + i * 0.18 }}
                    className="ticket-item"
                  >
                    <span className="ticket-item-left">
                      <CheckCircle2 className="ticket-item-check" />
                      {item.name}
                    </span>
                    <span className="ticket-item-right">
                      <span className="ticket-item-qty">{item.qty}</span>
                      <span className="ticket-item-price">{item.price}</span>
                    </span>
                  </motion.div>
                ))}
              </div>

              <div className="ticket-total">
                <span className="ticket-total-label">Total</span>
                <span className="ticket-total-amount">ETB 330.00</span>
              </div>

              <div className="ticket-barcode">
                {Array.from({ length: 32 }).map((_, i) => (
                  <div key={i} className="ticket-barcode-bar" style={{ height: `${(i * 37) % 100 >= 20 ? (i * 37) % 32 + 8 : 6}px` }} />
                ))}
              </div>
            </div>
            <div className="ticket-perforation" />
          </motion.div>
        </div>
      </section>

      {/* ============================== MARQUEE ============================== */}
      <div className="marquee" aria-hidden="true">
        <div className="marquee-track">
          {[...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((item, i) => (
            <span key={i} className="marquee-item">
              <i className={`bi ${i % 2 === 0 ? 'bi-star-fill' : 'bi-diamond-fill'} me-2`}
                 style={{ color: i % 2 === 0 ? '#C6A36A' : '#263D32', fontSize: '12px' }}></i>
              {item}
              <AccentDot color={i % 2 === 0 ? "orange" : "blue"} />
            </span>
          ))}
        </div>
      </div>

      {/* ============================== HOW IT WORKS ============================== */}
      <section id="how" className="section-how">
        <div className="section-how-inner">
          <div className="section-header">
            <SectionEyebrow>How it works</SectionEyebrow>
            <h2 className="section-title">Four steps from setup to order.</h2>
          </div>

          <div className="steps-grid">
            {STEPS.map((step, i) => {
              const Icon = step.icon;
              return (
                <motion.div
                  key={step.num}
                  initial={{ opacity: 0, y: 24 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: "-60px" }}
                  transition={{ duration: 0.5, delay: i * 0.1 }}
                  className="step-card"
                >
                  <div className="step-header">
                    <span className="step-number">{step.num}</span>
                    <div className={`step-icon ${i % 2 === 0 ? "step-icon-orange" : "step-icon-blue"}`}>
                      <Icon className="step-icon-svg" />
                    </div>
                  </div>
                  <h3 className="step-title">{step.title}</h3>
                  <p className="step-desc">{step.desc}</p>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ============================== FEATURED MENU ============================== */}
      <section id="menu" className="section-menu">
        <div className="section-menu-inner">
          <div className="menu-header">
            <div className="menu-header-left">
              <SectionEyebrow>Platform overview</SectionEyebrow>
              <h2 className="section-title">A workspace for restaurant operations.</h2>
            </div>
            <a href="#partner" className="menu-view-all">
              For restaurant owners <ChevronRight className="menu-view-icon" aria-hidden="true" />
            </a>
          </div>

          <div className="dishes-grid">
            {WORKFLOWS.map((workflow, i) => {
              const Icon = workflow.icon;
              return (
              <motion.div
                key={workflow.name}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-60px" }}
                transition={{ duration: 0.45, delay: (i % 3) * 0.08 }}
                className="dish-card"
              >
                <div className={`dish-image ${i % 2 === 0 ? "dish-image-orange" : "dish-image-blue"}`} aria-hidden="true">
                  <Icon className="dish-image-icon" />
                  <span className="dish-tag">{workflow.audience}</span>
                </div>
                <div className="dish-content">
                  <div className="dish-info">
                    <div>
                      <h3 className="dish-name">{workflow.name}</h3>
                      <p className="dish-desc">{workflow.description}</p>
                    </div>
                  </div>
                </div>
              </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ============================== FEATURES ============================== */}
      <section id="features" className="section-features">
        <div className="section-features-inner">
          <div className="features-header">
            <SectionEyebrow>Features</SectionEyebrow>
            <h2 className="section-title">Tools for menus and restaurant operations.</h2>
          </div>

          <div className="features-grid">
            {FEATURES.map((f, i) => {
              const Icon = f.icon;
              return (
                <motion.div
                  key={f.title}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: "-60px" }}
                  transition={{ duration: 0.5, delay: i * 0.08 }}
                  className="feature-card"
                >
                  <div className={`feature-icon ${i % 2 === 0 ? "feature-icon-orange" : "feature-icon-blue"}`}>
                    <Icon className="feature-icon-svg" aria-hidden="true" />
                  </div>
                  <h3 className="feature-title">{f.title}</h3>
                  <p className="feature-desc">{f.desc}</p>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ============================== PARTNER ============================== */}
      <section id="partner" className="section-partner">
        <div className="section-partner-inner">
          <div className="partner-grid">
            <div className="partner-content">
              <div className="partner-eyebrow">
                <span className="partner-eyebrow-line" />
                <span className="partner-eyebrow-text">Become a partner</span>
              </div>
              <h2 className="partner-title">
                Bring your restaurant online with <span className="partner-title-highlight">MenuNova</span>
              </h2>
              <p className="partner-subtitle">
                Create a restaurant account to manage your digital menu, table links, orders, and staff workflows.
              </p>
              <div className="partner-benefits">
                {PARTNER_BENEFITS.map((benefit) => {
                  const Icon = benefit.icon;
                  return (
                    <div key={benefit.title} className="partner-benefit">
                      <div className="partner-benefit-icon">
                        <Icon className="partner-benefit-icon-svg" />
                      </div>
                      <div>
                        <h4 className="partner-benefit-title">{benefit.title}</h4>
                        <p className="partner-benefit-desc">{benefit.desc}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
              <button type="button" onClick={handleGetStarted} className="partner-apply-btn">
                Register restaurant <ArrowRight className="partner-apply-icon" aria-hidden="true" />
              </button>
            </div>

            <div className="partner-card">
              <div className="partner-card-inner">
                <div className="partner-card-header">
                  <div className="partner-card-logo">
                    <span className="partner-card-logo-text">N</span>
                  </div>
                  <div>
                    <div className="partner-card-name">MenuNova</div>
                    <div className="partner-card-sub">Restaurant workspace</div>
                  </div>
                </div>
                <div className="partner-card-list">
                  {["Restaurant registration", "Menu management", "Table QR links", "Dine-in order tools"].map((item) => (
                    <div key={item} className="partner-card-item">
                      <CheckCircle2 className="partner-card-check" />
                      {item}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ============================== FAQ ============================== */}
      <section id="faq" className="section-faq">
        <div className="section-faq-inner">
          <div className="faq-header">
            <SectionEyebrow>FAQ</SectionEyebrow>
            <h2 className="section-title">Questions? We've got answers.</h2>
          </div>

          <div className="faq-list">
            {FAQS.map((faq, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.3, delay: index * 0.05 }}
                className="faq-item"
              >
                <button
                  type="button"
                  id={`faq-question-${index}`}
                  onClick={() => setActiveFaq(activeFaq === index ? null : index)}
                  className="faq-question"
                  aria-expanded={activeFaq === index}
                  aria-controls={`faq-answer-${index}`}
                >
                  <span className="faq-question-text">{faq.q}</span>
                  <ChevronRight className={`faq-chevron ${activeFaq === index ? "faq-chevron-open" : ""}`} aria-hidden="true" />
                </button>
                <AnimatePresence>
                  {activeFaq === index && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.3 }}
                      className="faq-answer"
                      id={`faq-answer-${index}`}
                      role="region"
                      aria-labelledby={`faq-question-${index}`}
                    >
                      <p className="faq-answer-text">
                        <i className="bi bi-chat-quote text-orange me-1"></i> {faq.a}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ============================== CTA ============================== */}
      <section id="order" className="section-cta">
        <div className="section-cta-inner">
          <div className="cta-content">
            <div className="cta-bg-pattern" />
            <div className="cta-bg-overlay" />
            <h2 className="cta-title">Restaurant ordering, organized.</h2>
            <p className="cta-subtitle">
              Set up your restaurant menu, share table links, and manage dine-in orders.
            </p>
            <div className="cta-buttons">
              <button type="button" onClick={handleGetStarted} className="cta-primary-btn">
                Register restaurant <ArrowRight className="cta-btn-icon" aria-hidden="true" />
              </button>
              <a href="#how" className="cta-secondary-btn">
                See how it works
              </a>
            </div>
          </div>
        </div>
      </section>
      </main>

      {/* ============================== FOOTER ============================== */}
      <footer className="footer">
        <div className="footer-inner">
          <div className="footer-center">
            <div className="footer-logo">
              <div className="footer-logo-icon">
                <span className="footer-logo-text-icon">N</span>
              </div>
              <span className="footer-logo-text">
                <span className="footer-logo-dark">Menu</span>
                <span className="footer-logo-orange">Nova</span>
              </span>
            </div>
            <p className="footer-desc-center">
              Restaurant tools for digital menus, table QR links, dine-in orders, and staff workflows.
            </p>
          </div>

          <div className="footer-links-center">
            <div className="footer-column-center">
              <h4 className="footer-title">Product</h4>
              <ul className="footer-links">
                <li><a href="#menu" className="footer-link">Platform overview</a></li>
                <li><a href="#how" className="footer-link">How it works</a></li>
                <li><a href="#features" className="footer-link">Features</a></li>
                <li><a href="#partner" className="footer-link">For restaurants</a></li>
              </ul>
            </div>

            <div className="footer-column-center">
              <h4 className="footer-title">Get started</h4>
              <ul className="footer-links">
                <li><Link to="/register" className="footer-link">Register your restaurant</Link></li>
              </ul>
            </div>

            <div className="footer-column-center">
              <h4 className="footer-title">Explore</h4>
              <ul className="footer-links">
                <li><a href="#faq" className="footer-link">Frequently asked questions</a></li>
                <li><a href="#top" className="footer-link">Back to top</a></li>
              </ul>
            </div>
          </div>

          <div className="footer-bottom-center">
            <span><i className="bi bi-c-circle text-orange me-1" aria-hidden="true"></i> {new Date().getFullYear()} MenuNova.</span>
          </div>
        </div>
      </footer>

    </div>
    </MotionConfig>
  );
}
