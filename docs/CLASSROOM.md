# Using Touch Twice in a class, and testing whether it works

Nothing on this page has been done yet. It is the plan.

## The problem

In a North Dakota State University study, 311 anatomy students were asked, before being taught it, to draw how a nerve cell's activity can change. Eleven of them (3.5%) correctly drew signals adding up, either across space or over time ([Slominski 2014](https://hdl.handle.net/10365/27280)).

That idea, called summation, is what turns "a nerve carries a message" into "a nerve cell decides". It is hard to draw because it happens in time, in milliseconds, out of sight. A flytrap does something very similar in seconds, in plain view.

Showing it is not enough. In [Crouch et al. (2004)](https://doi.org/10.1119/1.1707018), physics students who only watched a demonstration understood it no better than students who never saw it. Students who predicted first did better. So every experiment in **Guess first** waits for an answer before it runs.

## One 20-minute lesson

For Class 10, *Control and Coordination*. One phone or laptop between two is enough.

| Minutes | What happens | What to listen for |
|---|---|---|
| 0 to 2 | Ask: "If a plant has no nerves, how could it count to two?" Take answers. Do not correct them. | "It has a brain", "it remembers", "it's a reflex" |
| 2 to 6 | **Touch it.** Shut the trap. Then find the longest wait that still works. | Someone saying "it fades" |
| 6 to 8 | Raise the temperature. Find the longest wait again. | "It forgets faster" |
| 8 to 11 | **Nerve cell.** Fire it. Ask what changed and what stayed the same. | "Same rule, different clock" |
| 11 to 17 | **Guess first.** Partners must agree on an answer before tapping. | Which wrong idea the last screen names |
| 17 to 20 | **Check us.** Hide a dot. Ask: "What would convince you this model is wrong?" | Any answer that names a measurement |

## What a wrong answer tells the teacher

| Pupil keeps choosing | The idea behind it | What to do next |
|---|---|---|
| "It shuts" for two slow touches | Counts touches, ignores time | Watch the line at the bottom fall before the second touch |
| "It shuts" on hot days | Knows it fades, ignores temperature | Repeat the same wait at 15 °C and 35 °C |
| "It fires" for signals 250 ms apart | Judges by human time | Compare 250 ms with the 44 ms limit in the model |
| "The first one has faded" for a single touch | Right outcome, wrong reason | Ask what the first touch had to add to |

## How we would test it

**Question.** Does guessing first, in the app, teach summation better than watching the same animations?

**Design.** Two parallel classes at one school. One uses the app as built. The other watches a recording of the same six experiments for the same time. Which class gets which is decided by a coin toss.

**Measure.** The same six questions a day before, a day after and three weeks after. The main outcome is the total three weeks later, allowing for the score before. The last question is never practised in the app:

1. A flytrap is touched once by a falling twig. What happens, and why?
2. Two touches come 20 seconds apart, then two come 5 minutes apart. What happens each time, and why?
3. The same trap, same gap, on a cold and a hot day. Which is more likely to shut, and why?
4. A nerve cell gets two weak signals 5 ms apart, then two 500 ms apart. When is it more likely to fire?
5. Draw how a nerve cell's level changes when two signals arrive close together.
6. A security light switches on only if it senses movement twice within ten seconds. Name one thing it has in common with the flytrap and one difference.

Answers are marked by someone who does not know which class wrote them.

**How many pupils.** To detect a medium effect (0.5 standard deviations) four times out of five needs 64 pupils in each group. Two classes of 40 can only reliably detect a larger effect, about 0.64. Classes also share a teacher, which makes the true power lower. So the first run is a pilot: it tells us whether the questions work and how big a real study must be. It cannot prove the app works.

**What would change our minds.** If the two classes score the same three weeks later, guessing first is not earning its place in this app, and we would say so in this file.

**Consent.** Pupils are under 18, so the school and parents must agree first. No names are collected, only a code. The app itself stores nothing and sends nothing.
