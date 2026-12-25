'use strict';
// The fish of the reef for fish.cjs: their anatomy and their colours. Lengths are shares of the standard
// length, from the snout (t = 0) to the end of the tail stalk (t = 1). body: t, back, belly, half width.
// Fins: from .. to along the body, rays as [share of the base, length, angle over the body in degrees].
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const step = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (p, q, k) => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, p[2] + (q[2] - p[2]) * k];
const times = (p, k) => [p[0] * k, p[1] * k, p[2] * k];
// A band of the half width w around zero with a soft edge.
const band = (x, w, soft = .012) => 1 - step(w - soft, w + soft, Math.abs(x));

const species = {
  // Chaetodon rafflesii with the pale snout of the raccoon butterflyfish.
  butterfly: {
    body: [[0, .012, -.014, .010], [.045, .03, -.034, .024], [.1, .066, -.058, .042], [.16, .132, -.096, .058], [.24, .215, -.158, .074], [.34, .285, -.232, .088],
      [.46, .325, -.29, .093], [.58, .318, -.308, .086], [.7, .272, -.282, .07], [.82, .186, -.204, .047], [.92, .094, -.104, .028], [1, .064, -.066, .018]],
    round: 1.12, eye: [.155, .052, .036], gill: .3, mouth: [.05, -.012], scales: [34, 26],
    dorsal: {from: .3, to: .955, spines: 13, rays: [[0, .07, 62], [.12, .13, 58], [.35, .135, 46], [.6, .125, 36], [.8, .15, 26], [.93, .135, 12], [1, .1, 0]]},
    anal: {from: .63, to: .955, spines: 3, rays: [[0, .09, 62], [.18, .15, 54], [.5, .155, 40], [.8, .16, 24], [1, .1, 2]]},
    tail: {spread: 27, middle: .175, lobe: .185, power: 2, rays: 17}, pectoral: [.335, -.045, .25, 26, .13], pelvic: [.37, .2, .06],
    paint(q) {
      let c = mix([.95, .71, .06], [.96, .82, .24], step(.1, -.8, q.v));
      if (q.part === 'body' || q.part === 'dorsal' || q.part === 'anal') {
        const s = q.scale;
        if (q.part === 'body') {
          // The lattice: dusky edges of the scales.
          const flank = step(.3, .4, q.t) * step(1, .8, Math.abs(q.v));
          c = mix(c, [.55, .42, .1], flank * .62 * step(.55, .98, s.edge));
          c = mix(c, [.98, .9, .5], flank * .25 * step(.6, .1, s.edge));
          const pale = band(q.t - .27 + .1 * q.y, .03, .022);
          c = mix(c, [.95, .93, .82], .85 * pale + .6 * step(.12, .02, q.t));
          c = mix(c, [.88, .6, .2], step(.1, .22, q.y) * step(.26, .1, q.t) * .8);
          c = mix(c, [.028, .026, .03], band(q.t - .158 + .16 * (q.y - .05) - .5 * (q.y - .05) ** 2, .027 + .015 * Math.exp(-(((q.y - .05) / .06) ** 2)), .006) * step(-.2, -.14, q.y));
        } else {
          c = mix(c, [.95, .62, .06], .5 * q.along);
          c = mix(c, [.05, .045, .04], band(q.along - .87, .035, .02) * step(.35, .6, q.tau));
        }
      }
      if (q.part === 'tail') { c = mix(c, [.035, .035, .04], band(q.along - .6, .07, .03)); c = mix(c, [.93, .92, .85], step(.7, .78, q.along)); }
      if (q.part === 'pectoral') c = mix(c, [.95, .9, .7], .6);
      return {colour: c, shine: q.part === 'body' ? .3 : .1, clear: q.part === 'tail' ? .55 : q.part === 'pectoral' ? .86 : .12};
    },
    iris: [[.02, .02, .022], [.1, .08, .04]]
  },
  // Pseudanthias squamipinnis, the females and the young.
  anthias: {
    body: [[0, .016, -.012, .016], [.015, .04, -.03, .03], [.05, .072, -.055, .045], [.11, .108, -.084, .061], [.21, .145, -.118, .075], [.34, .168, -.144, .081],
      [.48, .165, -.152, .076], [.62, .145, -.138, .063], [.75, .11, -.104, .046], [.86, .076, -.072, .03], [.94, .064, -.062, .021], [1, .068, -.066, .016]],
    round: 1, eye: [.112, .032, .037], gill: .29, mouth: [.075, -.03], scales: [44, 20],
    dorsal: {from: .27, to: .9, spines: 10, rays: [[0, .06, 66], [.1, .1, 60], [.3, .1, 52], [.55, .1, 40], [.8, .135, 24], [.93, .12, 10], [1, .08, 0]]},
    anal: {from: .64, to: .89, spines: 3, rays: [[0, .07, 66], [.3, .13, 52], [.65, .15, 30], [1, .07, 6]]},
    tail: {spread: 25, middle: .13, lobe: .34, power: 2.3, rays: 17}, pectoral: [.3, -.03, .25, 22, .1], pelvic: [.34, .17, .035],
    paint(q) {
      let c = mix([.9, .42, .13], [.97, .7, .42], step(.45, -.75, q.v));
      if (q.part === 'body') {
        c = mix(c, [.98, .72, .2], .55 * step(.55, .1, q.scale.edge) * step(.3, .4, q.t));
        c = mix(c, [.62, .24, .1], .22 * step(.7, 1, q.scale.edge));
        // A violet and orange stripe runs from the eye to the pectoral fin.
        const way = q.y - (.022 - .24 * (q.t - .115));
        c = mix(c, [.62, .3, .78], band(way + .014, .008, .005) * step(.12, .16, q.t) * step(.36, .3, q.t));
        c = mix(c, [.96, .4, .1], band(way, .008, .005) * step(.12, .16, q.t) * step(.36, .3, q.t));
      } else {
        c = [.95, .6, .26];
        if (q.part === 'tail') c = mix(c, [.72, .34, .72], step(.7, 1, Math.abs(q.across)) * .8);
        if (q.part === 'dorsal' || q.part === 'anal') c = mix(c, [.68, .4, .74], step(.8, .95, q.along) * .7);
      }
      return {colour: c, shine: .35, clear: q.part === 'pectoral' ? .75 : .42};
    },
    iris: [[.015, .015, .02], [.55, .35, .5]]
  },
  // The males of the same: violet, with a long third spine.
  male: {
    like: 'anthias',
    dorsal: {from: .27, to: .9, spines: 10, rays: [[0, .06, 66], [.09, .12, 64], [.15, .3, 58], [.21, .14, 56], [.4, .12, 46], [.6, .12, 38], [.8, .16, 22], [.93, .14, 8], [1, .08, 0]], peak: .15},
    tail: {spread: 25, middle: .13, lobe: .42, power: 2.5, rays: 17},
    paint(q) {
      let c = mix([.6, .2, .46], [.84, .5, .62], step(.5, -.8, q.v));
      if (q.part === 'body') {
        c = mix(c, [.92, .56, .3], .6 * step(.5, .1, q.scale.edge) * step(.32, .42, q.t));
        c = mix(c, [.42, .1, .4], .3 * step(.7, 1, q.scale.edge));
        const way = q.y - (.022 - .24 * (q.t - .115));
        c = mix(c, [.95, .5, .2], band(way, .009, .005) * step(.12, .16, q.t) * step(.36, .3, q.t));
      } else {
        c = mix([.72, .28, .52], [.5, .22, .66], q.along);
        if (q.part === 'pectoral') c = mix([.85, .55, .6], [.75, .1, .3], band(q.along - .62, .13, .06) * band(q.across - .3, .4, .2));
      }
      return {colour: c, shine: .35, clear: q.part === 'pectoral' ? .6 : .36};
    },
    iris: [[.015, .015, .02], [.5, .3, .55]]
  },
  // Chromis viridis.
  chromis: {
    body: [[0, .014, -.014, .016], [.015, .041, -.036, .03], [.05, .085, -.072, .047], [.11, .138, -.115, .065], [.21, .196, -.167, .08], [.34, .232, -.206, .086],
      [.48, .234, -.216, .081], [.62, .199, -.19, .066], [.75, .138, -.135, .047], [.86, .084, -.082, .03], [.94, .066, -.065, .02], [1, .07, -.068, .016]],
    round: 1.02, eye: [.118, .034, .037], gill: .29, mouth: [.05, -.012], scales: [30, 15],
    dorsal: {from: .29, to: .86, spines: 12, rays: [[0, .05, 64], [.15, .1, 56], [.5, .1, 44], [.8, .13, 26], [1, .06, 4]]},
    anal: {from: .6, to: .86, spines: 2, rays: [[0, .07, 64], [.35, .13, 48], [.7, .13, 28], [1, .06, 6]]},
    tail: {spread: 25, middle: .11, lobe: .3, power: 2.1, rays: 17}, pectoral: [.31, -.03, .25, 25, .11], pelvic: [.36, .16, .035],
    paint(q) {
      let c = mix([.1, .5, .52], [.34, .8, .76], step(.75, -.3, q.v));
      c = mix(c, [.74, .93, .88], step(-.3, -1, q.v));
      if (q.part === 'body') {
        c = mix(c, [.36, .74, .8], .5 * step(.6, .1, q.scale.edge) * step(.26, .34, q.t));
        c = mix(c, [.1, .4, .42], .3 * step(.72, 1, q.scale.edge));
        c = mix(c, [.12, .42, .86], .75 * band(q.y - .02 - .16 * q.t, .007, .005) * step(.1, .07, q.t));
      } else c = mix([.62, .86, .84], [.42, .72, .76], q.along);
      return {colour: c, shine: q.part === 'body' ? .85 : .2, clear: q.part === 'pectoral' ? .85 : .55};
    },
    iris: [[.015, .02, .025], [.55, .74, .74]]
  },
  // Amphiprion ocellaris.
  clown: {
    body: [[0, .02, -.022, .024], [.015, .05, -.05, .042], [.045, .085, -.08, .06], [.1, .125, -.11, .077], [.2, .17, -.15, .092], [.33, .2, -.178, .098],
      [.47, .205, -.188, .094], [.62, .185, -.172, .078], [.75, .145, -.138, .057], [.86, .108, -.104, .038], [.94, .094, -.092, .027], [1, .096, -.094, .022]],
    round: .96, eye: [.13, .042, .032], gill: .27, mouth: [.05, -.02], scales: [46, 24],
    dorsal: {from: .27, to: .93, spines: 10, rays: [[0, .06, 66], [.12, .09, 60], [.42, .068, 50], [.52, .075, 46], [.75, .145, 32], [.92, .15, 16], [1, .1, 0]]},
    anal: {from: .6, to: .92, spines: 2, rays: [[0, .07, 66], [.35, .13, 50], [.75, .16, 26], [1, .1, 4]]},
    tail: {spread: 27, middle: .25, lobe: .19, power: 2.2, rays: 15}, pectoral: [.3, -.05, .25, 36, .16], pelvic: [.34, .17, .07],
    paint(q) {
      let c = mix([.9, .31, .025], [.96, .45, .06], step(.8, -.6, q.v));
      if (q.part === 'body') c = mix(c, [.66, .16, .02], .16 * step(.7, 1, q.scale.edge));
      // Three white bars with black rims; the middle one bulges forwards.
      const bars = [[.262 + .06 * q.y * q.y * 8 - .02 * step(0, .12, q.y), .034], [.575 - .075 * Math.exp(-(((q.y - .012) / .055) ** 2)), .046 + .034 * Math.exp(-(((q.y - .012) / .05) ** 2))], [.935, .022]];
      if (q.part === 'body' || q.part === 'dorsal' || q.part === 'anal') for (const [at, w] of bars) {
        c = mix(c, [.02, .018, .02], band(q.t - at, w + .016, .006));
        c = mix(c, [.93, .94, .95], band(q.t - at, w, .005));
      }
      if (q.part !== 'body') {
        const rim = q.part === 'tail' ? Math.max(q.along, .72 + .3 * Math.abs(q.across) ** 4) : q.part === 'pectoral' ? Math.max(q.along, .66 + .34 * Math.abs(q.across) ** 3) : q.along;
        c = mix(c, [.018, .017, .02], step(.76, .83, rim));
        c = mix(c, [.85, .86, .9], step(.955, .985, q.along) * .7);
      }
      return {colour: c, shine: .1, clear: .16};
    },
    iris: [[.012, .012, .014], [.75, .28, .05]]
  },
  // Acanthurus leucosternon.
  tang: {
    body: [[0, .014, -.03, .014], [.015, .034, -.052, .024], [.05, .086, -.084, .037], [.1, .16, -.122, .052], [.19, .234, -.182, .069], [.32, .272, -.232, .08],
      [.46, .275, -.248, .081], [.6, .25, -.234, .072], [.74, .185, -.178, .054], [.85, .1, -.098, .035], [.93, .058, -.058, .022], [1, .06, -.06, .017]],
    round: 1.08, eye: [.165, .125, .028], gill: .26, mouth: [.035, -.03], scales: [110, 60],
    dorsal: {from: .24, to: .93, spines: 9, rays: [[0, .05, 60], [.12, .09, 54], [.5, .115, 40], [.85, .125, 24], [1, .06, 2]]},
    anal: {from: .4, to: .93, spines: 3, rays: [[0, .05, 62], [.2, .085, 52], [.6, .105, 38], [.88, .115, 22], [1, .05, 2]]},
    tail: {spread: 31, middle: .16, lobe: .25, power: 2.4, rays: 17}, pectoral: [.265, -.05, .27, 26, .12], pelvic: [.29, .13, .03],
    paint(q) {
      let c = mix([.2, .42, .8], [.36, .6, .88], step(.8, -.7, q.v));
      if (q.part === 'body') {
        // The dark mask, the white throat, the line along the dorsal fin.
        const face = q.t - .235 - .028 * Math.cos(q.y * 9);
        c = mix(c, [.018, .022, .045], step(.012, -.012, face));
        c = mix(c, [.93, .95, .97], band(q.t - .15 - .4 * Math.max(0, -.06 - q.y), .085, .015) * step(-.075, -.1, q.y + .25 * Math.max(0, .12 - q.t)));
        c = mix(c, [.05, .07, .13], step(.9, .965, q.v) * step(.2, .3, q.t));
        c = mix(c, [.95, .78, .06], step(.88, .94, q.t) * step(.045, .03, Math.abs(q.y)) + step(.955, .99, q.t));
        c = mix(c, [.97, .85, .2], band(q.y, .008, .004) * band(q.t - .925, .035, .01));
      }
      if (q.part === 'dorsal') { c = mix([.96, .78, .05], [.98, .84, .16], q.along); c = mix(c, [.03, .03, .05], band(q.along - .9, .03, .02)); c = mix(c, [.75, .88, .97], step(.94, .97, q.along)); }
      if (q.part === 'anal' || q.part === 'pelvic') c = mix([.82, .9, .96], [.6, .8, .95], step(.8, .95, q.along));
      if (q.part === 'tail') { c = mix([.9, .94, .96], [.02, .03, .06], step(.8, .92, Math.abs(q.across)) + band(q.along - .82, .05, .03)); c = mix(c, [.55, .78, .96], step(.9, .94, q.along)); c = mix(c, [.95, .78, .06], step(.14, .06, q.along)); }
      if (q.part === 'pectoral') c = mix([.95, .8, .12], [.96, .88, .4], q.along);
      return {colour: c, shine: .18, clear: q.part === 'pectoral' ? .5 : .14};
    },
    iris: [[.012, .012, .016], [.03, .03, .05]]
  },
  // Zanclus cornutus.
  idol: {
    body: [[0, .01, -.014, .009], [.05, .026, -.03, .02], [.11, .048, -.05, .034], [.17, .1, -.08, .046], [.23, .205, -.14, .058], [.32, .335, -.24, .07],
      [.44, .405, -.33, .077], [.56, .385, -.345, .072], [.68, .3, -.29, .058], [.8, .182, -.186, .041], [.91, .086, -.09, .026], [1, .062, -.064, .017]],
    round: 1.15, eye: [.2, .085, .03], gill: .3, mouth: [.035, -.01], scales: [120, 90],
    dorsal: {from: .37, to: .95, spines: 6, rays: [[0, .1, 74], [.06, .27, 68], [.1, .4, 62], [.12, .8, 57], [.13, 1.16, 55], [.142, .66, 51], [.165, .38, 46], [.21, .29, 41], [.28, .25, 36], [.5, .2, 28], [.8, .15, 16], [1, .07, 0]], curl: 50, whole: true, peak: .13},
    anal: {from: .6, to: .95, spines: 3, rays: [[0, .12, 66], [.2, .3, 50], [.4, .26, 38], [.75, .17, 20], [1, .07, 2]]},
    tail: {spread: 27, middle: .17, lobe: .22, power: 2.2, rays: 17}, pectoral: [.33, -.06, .23, 26, .12], pelvic: [.36, .24, .035],
    paint(q) {
      let c = mix([.95, .92, .72], [.95, .95, .9], step(.7, -.5, q.v));
      const back = q.t + .1 * q.y;
      if (q.part === 'body' || q.part === 'dorsal' || q.part === 'anal') {
        c = mix(c, [.95, .8, .16], step(.5, .72, q.t) * (q.part === 'body' ? .85 : .5));
        // Two broad black bands: through the eye to the belly, and before the tail stalk.
        const first = q.t - (.262 + .16 * Math.max(0, q.y - .06) + .22 * Math.max(0, -q.y - .02));
        c = mix(c, [.02, .02, .024], band(first, .07 + .1 * Math.max(0, -q.y), .006) * (q.part === 'dorsal' ? step(.1, .02, q.along) : 1));
        c = mix(c, [.55, .75, .9], band(first - .084 - .1 * Math.max(0, -q.y), .004, .003) * .8);
        c = mix(c, [.02, .02, .024], band(back - .79, .062, .008));
        c = mix(c, [.95, .95, .92], band(back - .862, .009, .004));
        if (q.part === 'dorsal') c = mix(c, [.97, .97, .95], step(.3, .2, q.tau));
        if (q.part === 'body') {
          c = mix(c, [.94, .94, .92], step(.2, .16, q.t - .1 * q.y));
          // The orange saddle on the snout with its dark rim.
          const saddle = Math.hypot((q.t - .115) * 1.1, (q.y - .044) * 1.8);
          c = mix(c, [.03, .025, .03], step(.05, .044, saddle)); c = mix(c, [.93, .52, .08], step(.04, .034, saddle));
          c = mix(c, [.05, .04, .045], step(.045, .035, q.t) * .85);
        }
      }
      if (q.part === 'tail') { c = mix([.02, .02, .024], [.9, .92, .95], step(.88, .93, q.along)); c = mix(c, [.93, .93, .9], step(.06, .02, q.along)); }
      if (q.part === 'pelvic') c = [.03, .03, .035];
      if (q.part === 'pectoral') c = [.93, .92, .84];
      return {colour: c, shine: .2, clear: q.part === 'pectoral' ? .8 : q.part === 'tail' ? .08 : q.part === 'dorsal' && q.tau < .2 ? .04 : .14};
    },
    iris: [[.012, .012, .014], [.12, .09, .06]]
  },
  // Chlorurus sordidus, a grown male.
  parrot: {
    body: [[0, .045, -.045, .032], [.012, .066, -.062, .046], [.04, .094, -.082, .062], [.1, .132, -.112, .082], [.2, .17, -.146, .1], [.32, .19, -.172, .108],
      [.46, .19, -.182, .107], [.6, .172, -.17, .093], [.74, .136, -.136, .069], [.86, .1, -.1, .045], [.94, .088, -.088, .033], [1, .09, -.09, .026]],
    round: .94, eye: [.165, .072, .02], gill: .3, mouth: [.045, -.012], scales: [25, 11],
    dorsal: {from: .3, to: .93, spines: 9, rays: [[0, .055, 62], [.15, .08, 54], [.6, .085, 42], [.9, .1, 26], [1, .06, 4]]},
    anal: {from: .6, to: .92, spines: 3, rays: [[0, .05, 60], [.3, .078, 48], [.8, .09, 28], [1, .05, 4]]},
    tail: {spread: 22, middle: .17, lobe: .235, power: 3.4, rays: 15}, pectoral: [.33, -.02, .24, 30, .12], pelvic: [.35, .15, .035],
    paint(q) {
      let c = mix([.1, .42, .4], [.2, .6, .55], step(.7, -.6, q.v));
      if (q.part === 'body') {
        const flank = step(.3, .37, q.t);
        c = mix(c, [.8, .45, .4], flank * .8 * step(.62, .86, q.scale.edge));
        c = mix(c, [.12, .62, .62], flank * .4 * step(.5, .1, q.scale.edge));
        c = mix(c, [.78, .6, .34], .62 * step(.24, .1, Math.hypot((q.t - .62) * .8, q.y + .01)));
        c = mix(c, [.16, .5, .42], .5 * step(.34, .26, q.t));
        // Blue green lines around the mouth and behind the eye, on a dull pink cheek.
        c = mix(c, [.62, .42, .4], .55 * step(.05, .1, q.t) * step(.31, .25, q.t) * step(.03, -.03, q.y));
        for (const [a, b, w, from, to] of [[.03, .3, .005, .03, .15], [-.03, .12, .006, .03, .2], [.066, -.16, .005, .19, .28], [.1, .1, .004, .18, .25]]) c = mix(c, [.08, .62, .66], .8 * band(q.y - a - b * (q.t - .1) - .006 * Math.sin(q.t * 55 + a * 90), w, .005) * step(from - .01, from + .02, q.t) * step(to + .02, to - .02, q.t));
        // The beak.
        c = mix(c, [.66, .84, .78], step(.034, .028, q.t));
      } else {
        c = mix([.85, .5, .42], [.08, .5, .74], step(.62, .74, q.along) + step(.2, .08, q.along));
        if (q.part === 'tail') c = mix([.12, .5, .5], [.1, .55, .76], step(.75, .85, Math.max(q.along, Math.abs(q.across)))), c = mix(c, [.82, .5, .4], band(q.along - .5, .2, .1) * .45);
        if (q.part === 'pectoral') c = mix([.2, .62, .66], [.12, .4, .7], step(.5, .9, -q.across));
      }
      return {colour: c, shine: .25, clear: q.part === 'pectoral' ? .6 : .2};
    },
    iris: [[.012, .012, .014], [.75, .4, .2]]
  },
  // Abudefduf vaigiensis.
  sergeant: {
    body: [[0, .016, -.016, .018], [.015, .05, -.044, .034], [.05, .104, -.084, .052], [.11, .168, -.132, .071], [.21, .228, -.186, .088], [.34, .258, -.222, .096],
      [.48, .252, -.23, .09], [.62, .216, -.203, .074], [.75, .152, -.147, .052], [.86, .096, -.094, .034], [.94, .078, -.077, .024], [1, .083, -.081, .019]],
    round: 1.02, eye: [.135, .05, .034], gill: .29, mouth: [.045, -.016], scales: [30, 15],
    dorsal: {from: .27, to: .9, spines: 13, rays: [[0, .05, 64], [.15, .085, 56], [.55, .085, 44], [.8, .16, 26], [.92, .14, 12], [1, .07, 0]]},
    anal: {from: .58, to: .88, spines: 2, rays: [[0, .06, 64], [.4, .16, 44], [.7, .16, 24], [1, .06, 4]]},
    tail: {spread: 26, middle: .13, lobe: .27, power: 2.2, rays: 17}, pectoral: [.31, -.04, .26, 26, .13], pelvic: [.35, .19, .04],
    paint(q) {
      let c = mix([.8, .86, .87], [.93, .95, .95], step(.3, -.6, q.v));
      if (q.part === 'body' || q.part === 'dorsal' || q.part === 'anal') {
        c = mix(c, [.92, .82, .2], step(.25, .75, q.v) * step(.2, .34, q.t) * .85);
        c = mix(c, [.45, .52, .52], step(.24, .1, q.t) * step(0, .1, q.y) * .7);
        if (q.part === 'body') c = mix(c, [.6, .67, .7], .3 * step(.7, 1, q.scale.edge));
        const thin = step(-1.05, -.2, q.v);
        for (const at of [.285, .435, .585, .735, .885]) c = mix(c, [.035, .045, .07], band(q.t - at + .015 * q.v, .028 * thin + .004, .01) * step(-1, -.65, q.v));
      }
      if (q.part === 'dorsal') c = mix(c, [.4, .46, .46], step(.3, .7, q.along) * .8);
      if (q.part === 'tail' || q.part === 'anal') c = mix(c, [.55, .6, .6], .6);
      return {colour: c, shine: q.part === 'body' ? .7 : .1, clear: q.part === 'pectoral' ? .85 : .45};
    },
    iris: [[.012, .012, .014], [.75, .74, .55]]
  },
  // Thalassoma lunare.
  wrasse: {
    body: [[0, .014, -.014, .015], [.02, .034, -.03, .028], [.06, .058, -.05, .042], [.12, .084, -.074, .055], [.22, .114, -.102, .068], [.35, .13, -.122, .074],
      [.5, .133, -.128, .073], [.65, .122, -.118, .063], [.78, .1, -.098, .047], [.9, .08, -.078, .031], [1, .076, -.076, .02]],
    round: .96, eye: [.13, .036, .02], gill: .28, mouth: [.06, -.01], scales: [27, 11],
    dorsal: {from: .28, to: .92, spines: 8, rays: [[0, .035, 60], [.15, .055, 50], [.6, .07, 40], [.92, .08, 24], [1, .04, 2]]},
    anal: {from: .55, to: .91, spines: 3, rays: [[0, .035, 60], [.2, .055, 50], [.8, .068, 28], [1, .035, 2]]},
    tail: {spread: 22, middle: .12, lobe: .3, power: 3.2, rays: 15}, pectoral: [.3, -.01, .21, 28, .09], pelvic: [.32, .1, .025],
    paint(q) {
      let c = mix([.1, .38, .26], [.26, .66, .5], step(.7, -.7, q.v));
      if (q.part === 'body') {
        const flank = step(.3, .36, q.t);
        // A dark red upright line on every scale.
        c = mix(c, [.45, .12, .2], flank * .72 * band(q.scale.a - .28, .15, .1));
        c = mix(c, [.14, .4, .66], .75 * step(.34, .26, q.t));
        for (const [a, b, w] of [[.075, .1, .01], [.03, -.34, .011], [-.02, -.12, .01], [-.062, .1, .008]]) c = mix(c, [.75, .2, .42], band(q.y - a - b * (q.t - .13) + .012 * Math.sin(q.t * 30), w, .005) * step(.05, .09, q.t) * step(.31, .25, q.t));
      } else {
        c = mix([.2, .55, .62], [.75, .2, .4], band(q.along - .45, .22, .08));
        if (q.part === 'tail') c = mix([.95, .8, .2], [.08, .3, .75], step(.55, .75, Math.abs(q.across))), c = mix(c, [.75, .2, .4], band(Math.abs(q.across) - .84, .06, .03) * .8);
        if (q.part === 'pectoral') c = mix([.8, .24, .5], [.1, .35, .85], step(.55, .8, q.along) + step(.6, .85, Math.abs(q.across)));
      }
      return {colour: c, shine: .4, clear: q.part === 'pectoral' ? .3 : .3};
    },
    iris: [[.012, .012, .014], [.7, .3, .3]]
  },
  // Caesio caerulaurea.
  fusilier: {
    body: [[0, .012, -.014, .014], [.015, .028, -.03, .026], [.05, .054, -.054, .041], [.12, .084, -.084, .057], [.22, .11, -.11, .071], [.36, .126, -.126, .079],
      [.5, .122, -.125, .076], [.64, .102, -.106, .063], [.78, .068, -.071, .043], [.88, .042, -.043, .027], [.95, .034, -.034, .018], [1, .037, -.037, .014]],
    round: .92, eye: [.095, .012, .029], gill: .24, mouth: [.05, -.012], scales: [58, 22],
    dorsal: {from: .31, to: .88, spines: 10, rays: [[0, .04, 60], [.12, .085, 52], [.5, .06, 38], [.9, .05, 20], [1, .03, 4]]},
    anal: {from: .6, to: .88, spines: 3, rays: [[0, .04, 60], [.2, .065, 50], [.8, .05, 24], [1, .03, 4]]},
    tail: {spread: 27, middle: .07, lobe: .29, power: 1.5, rays: 17}, pectoral: [.27, -.02, .22, 16, .07], pelvic: [.33, .12, .025],
    paint(q) {
      let c = mix([.04, .17, .42], [.12, .46, .78], step(.95, .2, q.v));
      c = mix(c, [.84, .91, .95], step(.12, -.3, q.v));
      if (q.part === 'body') {
        c = mix(c, [.88, .74, .22], band(q.v - .33 + .1 * (q.t - .4), .11, .05) * step(.2, .28, q.t) * .9);
        c = mix(c, [.98, .98, .95], .3 * band(q.v - .1, .06, .04) * step(.2, .3, q.t));
        c = mix(c, times(c, .72), .35 * step(.7, 1, q.scale.edge));
      } else {
        c = [.72, .82, .88];
        if (q.part === 'tail') c = mix([.7, .84, .92], [.03, .05, .1], band(Math.abs(q.across) - .72, .12, .05) * step(.1, .3, q.along));
      }
      return {colour: c, shine: q.part === 'body' ? .4 + .6 * step(.3, -.1, q.v) : .15, clear: q.part === 'pectoral' ? .85 : .5};
    },
    iris: [[.012, .014, .02], [.75, .82, .85]]
  }
};
for (const one of Object.values(species)) if (one.like) for (const [key, value] of Object.entries(species[one.like])) one[key] ??= value;
module.exports = {species, clamp, step, mix, times, band};
