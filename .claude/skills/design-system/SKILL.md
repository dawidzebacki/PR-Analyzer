---
name: design-system
description: Design tokens, typography, layout, buttons, navbar/footer patterns and animation rules (passport-photo.online style). Use when building or styling any UI, landing, or dashboard component.
---

# Design System (extracted from passport-photo.online)

## Fonts
- **Headings:** PT Serif, Bold 700 (Google Fonts, preloaded, font-display: block)
- **Body/UI:** Inter, variable weight 100-900 (Google Fonts, preloaded, font-display: block)
- Configure both with next/font/google

## Colors (Tailwind config)
These are extracted from the actual passport-photo.online CSS variables:

```
primary:        #4E43E1   (hsla(244,72%,57%) — indigo/purple, main CTA buttons)
primary-hover:  #3B2FA0   (hsl(244,53%,44%) — darker purple on hover)
navy:           #1D253B   (hsla(224,34%,17%) — main text color, navbar text, footer)
black:          #000000   (hsla(0,0%,0%) — some headings use pure black)
accent-green:   #35BA80   (hsla(154,56%,47%) — Trustpilot, success states, valid)
accent-blue:    #0070F3   (hsla(217,100%,49%) — links)
background:     #EFF6FA   (hsla(197,54%,97%) — page background, light blue tint)
surface:        #FFFFFF   (white — cards, navbar, footer, secondary sections)
border:         #E8ECFC   (hsla(228,93%,95%) — light blue borders, separators)
text:           #1D253B   (same as navy — main body text)
text-muted:     #6B6F85   (hsla(229,11%,47%) — secondary text, descriptions — WCAG AA compliant)
text-secondary: #5C6370   (hsla(225,9%,43%) — inactive tabs, less prominent text)
error:          #E04E6A   (hsla(353,81%,63%) — error states)
error-bg:       #FDE8E8   (hsla(2,100%,95%) — error background)
```

## Typography Scale (from CSS)
Headings use PT Serif Bold, body uses Inter:

```
h1:
  desktop: font-size 4.5rem (72px), line-height 5rem (80px), letter-spacing -0.15rem, PT Serif 700
  mobile:  font-size 2.5rem (40px), line-height 2.875rem (46px), letter-spacing -0.08rem

h2:
  desktop: font-size 3rem (48px), line-height 3.375rem (54px), letter-spacing -0.1125rem, PT Serif 700
  mobile:  font-size 2rem (32px), line-height 2.375rem (38px), letter-spacing -0.0625rem

h3:
  desktop: font-size 2.5rem (40px), line-height 2.875rem (46px), letter-spacing -0.08rem, PT Serif 700
  mobile:  font-size 1.5rem (24px), line-height 1.875rem (30px), letter-spacing -0.0625rem

subtitle-medium:
  desktop: font-size 1.5rem (24px), line-height 1.875rem (30px), Inter 500, letter-spacing -0.047rem
  mobile:  font-size 1.125rem (18px), line-height 1.75rem (28px), Inter 400 or 500

body:
  font-size 1rem (16px), line-height 1.5rem (24px), Inter 400, letter-spacing -0.009rem

body-large:
  font-size 1.125rem (18px), line-height 1.75rem (28px), Inter 400

small:
  font-size 0.875rem (14px), line-height 1.25rem (20px), Inter 400

nav-item:
  desktop: font-size 16px, Inter 600, line-height 22px
  mobile:  font-size 18px, Inter 600

section-heading-small (subheadings like "As seen in"):
  font-size 0.875rem, Inter 400-500
```

## Layout
```
Container max-width:   1110px (main content)
Navbar max-width:      1440px
Horizontal padding:    18px (mobile/desktop base)
                       32px (navbar desktop padding)
Section spacing:       Varies, typically 80-120px vertical between sections
Navbar height:         100px (desktop), 66px (mobile)
```

## Border Radius
```
r-sm:   4px   (small elements, checkboxes)
r-md:   6px   (inputs, small cards)
r-lg:   8px   (buttons, cards, main elements)
r-xl:   12px  (larger cards, containers)
r-2xl:  16px  (document list container)
r-full: 36px  (pills, badges)
```

## Buttons (from CSS)
```
Primary:
  bg: primary (#4E43E1), color: white
  height: 60px, padding: 0 50px
  font: Inter 500, 1rem/1.5rem, letter-spacing: -0.019rem
  border-radius: 8px (NOT rounded-full)
  hover: primary-hover (#3B2FA0)
  disabled: bg #D8DBE5, color: #7B8494

Secondary:
  bg: transparent, color: navy (#1D253B), border: 1px solid navy
  hover: text color primary, border color primary

Small/CTA in navbar:
  padding: 8px 20px, auto height
```

## Spacing Scale
```
sp1: 5px    sp6: 30px    sp11: 55px
sp2: 10px   sp7: 35px    sp12: 64px
sp3: 15px   sp8: 40px    sp13: 65px
sp4: 20px   sp9: 45px    sp14: 70px
sp5: 25px   sp65: 32px   sp15: 75px
```

## Section Backgrounds
Sections alternate between two backgrounds:
- **Primary section bg:** hsla(197,54%,97%) — light blue tint (#EFF6FA)
- **Secondary section bg:** white (#FFFFFF)

## Navbar
- Sticky on scroll, white bg with subtle bottom shadow: `0 1px 0 0 hsla(228,93%,95%,1)`
- Logo left, menu items center/right
- CTA button appears in navbar on scroll (opacity transition)
- Mobile: hamburger menu, slide-in from right

## Footer
- White background with top border separator (hsla(228,93%,95%))
- Grid layout: Logo + 4 columns of links + app download card
- Bottom bar: legal links, language selector
- Link text: Inter 500, 0.875rem, color navy
- Category headers: Inter 600, 0.875rem
- "Get the App" card has bg: hsla(197,54%,97%) (same light blue)

## Key Visual Patterns from Screenshots
1. **Hero:** Left text + right image on desktop; centered text + CTA + image below on mobile
2. **Social proof:** "As seen in" row of gray media logos with horizontal separator below
3. **How it works:** 3 columns with illustrations, PT Serif headings, Inter descriptions
4. **Section separators:** Often full-width 1px lines in border color
5. **Cards:** White bg, rounded-xl (12px), subtle shadow, on light blue section bg
6. **Document cards:** Light blue bg (hsla(197,54%,97%)), rounded-xl, hover: slightly darker blue bg
7. **Rating section:** Two-column layout, PT Serif heading left, stars right

## Animations (Framer Motion)
- Fade in up: initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
- Stagger children: staggerChildren: 0.1
- Scroll trigger: whileInView with viewport={{ once: true }}
- Duration: 0.5s default, 0.3s for micro-interactions
- Easing: easeOut
