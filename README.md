# Touch Twice

**A Venus flytrap ignores one touch and shuts on the second. A nerve cell adds up signals the same way, more than a thousand times faster. Touch both.**

Touch Twice is a 3D science lesson that runs in a browser. You touch the plant, guess what it will do next, and then try to break the model that runs it.

**[Try it](https://touch-twice.vercel.app)** or **[watch the film](https://touch-twice.vercel.app/film.mp4)** (2 minutes 25 seconds).

![The flytrap after one touch: the touched lobe glows, and a line at the bottom shows how much of that touch is left](docs/touch.jpg)

## Try it in one minute

1. Open [touch-twice.vercel.app](https://touch-twice.vercel.app). There is nothing to install and no sign-in.
2. Click one dark hair inside the trap. It glows, and nothing else happens.
3. Click a second hair before the glow fades. The trap shuts.
4. Reopen it, turn the temperature up to 40 °C, and wait a little longer. Now two touches are not enough.
5. Switch to **Nerve cell** and do the same thing with milliseconds instead of seconds.

Then open **Guess first** for six questions with fresh numbers, or **Check us** to test the model against a real experiment.

## Why it exists

Before being taught it, only 11 of 311 anatomy students in [one study](https://hdl.handle.net/10365/27280) could draw how nerve signals add up. That idea is the difference between "a nerve carries a message" and "a nerve cell decides". It is hard to see because it happens in milliseconds. A flytrap does something very similar in seconds, in plain view.

## The rule

Every touch adds 1 to a running level. The level leaks away. If a touch lifts it over a line, the creature reacts.

```
level(t) = sum of exp(-(t - touch) / tau)        reacts when level >= 1.11
```

This is a leaky integrate-and-fire model, the simplest standard model of a nerve cell. Only the clock differs: `tau` is 33 seconds for the plant at 20 °C and 20 milliseconds for the nerve cell. Heat makes the plant forget faster, by a factor of about 1.5 for every 10 °C.

## Is it true?

In 2006, Molis, Patten and Weidner, at the University of Cologne's Botanical Institute, touched real flytraps twice, 60 seconds apart, at six temperatures. The model has three fitted numbers.

| Test | Average miss |
|---|---|
| Fitted to all six temperatures | 1.3 points out of 100 |
| Each temperature hidden in turn, then predicted | 2.6 points (worst 5.1) |
| The same model, but heat is not allowed to matter | 31.6 points |
| Heat's effect set anywhere from ×1.2 to ×1.8 | under 2.5 points |
| A different lab's memory time (39.71 s instead of 33.24 s) | 1.3 points |

`npm test` re-runs every one of these. The app shows the hidden-dot test live, so you can hide any dot yourself.

**What this does not show.** Six temperatures, one species and one lab make the rule plausible, not proven. The data is sure that heat matters (84 traps in 100 shut at 20 °C, 21 at 30 °C) but loose about how strongly, so the waiting times the app shows are estimates. The six values were read off a printed graph by a later author whose paper is a preprint; three of them also appear in the text of the 2006 paper. The model treats all six hairs alike, though the 2006 study found that memory faded faster when two different hairs were touched. Traps vary a lot: a 2020 lab study found half stopped responding after about 31 seconds. A flytrap has no neurons. The two share a rule, not a nervous system. The app's Notes screen lists every simplification.

**No classroom has used it yet.** The design follows a published result (Crouch et al. 2004): students who predicted a demonstration before seeing it understood it better, and students who only watched did no better than those who never saw it. Whether Touch Twice has that effect is untested. The [lesson plan and evaluation plan](docs/CLASSROOM.md) say how we would find out, and what would change our minds.

## How it is built

![Architecture](docs/architecture.svg)

| Part | File |
|---|---|
| The rule, the fit and the hidden-dot test | `src/model.ts` |
| The published measurements | `src/data.ts` |
| Questions, answers and what a wrong answer says about your idea | `src/guess.ts` |
| The trap, fly, nerve cell and glow, all drawn by code | `src/scene/` |
| The live line of what is still remembered | `src/trace.ts` |

There is one source of truth. The 3D scene, the live line, the quiz answers and the chart all call `src/model.ts`, so an answer in the quiz cannot disagree with what the plant does. No answer comes from an AI model, and the app makes no network calls once loaded.

Slow computers step down in picture quality by themselves, so the timing stays right.

## Run it

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # 20 tests
npm run build    # static files in dist/
```

## Sources

- Molis, Patten, Weidner (2006). *The time memory of the Venus flytrap.* Carnivorous Plant Newsletter 35(4). [doi:10.55360/cpn354.am788](https://doi.org/10.55360/cpn354.am788)
- Suda et al. (2020). Nature Plants 6. [doi:10.1038/s41477-020-00773-1](https://doi.org/10.1038/s41477-020-00773-1)
- Burri et al. (2020). PLOS Biology. [doi:10.1371/journal.pbio.3000740](https://doi.org/10.1371/journal.pbio.3000740)
- Rahman (2026). Preprint, not peer reviewed. [preprints.org/manuscript/202610.1154](https://www.preprints.org/manuscript/202610.1154)
- Eliasmith lab. [Membrane time constants](https://www.compneuro.uwaterloo.ca/research/constants-constraints/membrane-time-constant-tau_rc.html)
- Slominski (2014). *Drawing on Student Knowledge in Human Anatomy and Physiology.* MS thesis, North Dakota State University. [hdl:10365/27280](https://hdl.handle.net/10365/27280)
- Crouch, Fagen, Callan, Mazur (2004). American Journal of Physics 72. [doi:10.1119/1.1707018](https://doi.org/10.1119/1.1707018)

## How AI was used

Claude, an AI assistant, wrote most of the code, helped find and check the sources, and helped with the words. Arham Begani chose the direction, set the bar and decided what to enter. The film's voice is AI (Kokoro), and its music was made by code. The app itself contains no AI model.

Built from scratch, starting on 27 December 2026. Libraries: [three.js](https://threejs.org) (MIT). Fonts: Bricolage Grotesque and Atkinson Hyperlegible Next (SIL Open Font License).

MIT licence.
