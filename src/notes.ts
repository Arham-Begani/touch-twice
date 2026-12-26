export const NOTES = `
  <h2>What is going on here</h2>
  <p>Each touch adds one to a running level. The level leaks away at a steady rate, like water from a bucket with a hole. If a touch lifts it over a line, the trap shuts. A nerve cell follows the same rule when it adds up signals, only its bucket empties in milliseconds. Scientists call this a leaky integrate-and-fire model. It is the simplest standard model of a nerve cell.</p>
  <p>Look closely at the glow. Each cell goes dark at its own moment, so when 60% of a touch is left, about 60% of the cells are still lit.</p>
  <h3>For Class 10: Control and Coordination</h3>
  <ul>
    <li><b>How does a plant pass on a touch without nerves?</b> Electrical and chemical signals travel from cell to cell. Plants have no special tissue just for this job; animals do.</li>
    <li><b>How does a plant move without muscles?</b> Its cells change shape by changing how much water they hold.</li>
    <li><b>What is different about touch-me-not?</b> It folds after one touch. The flytrap usually needs two.</li>
  </ul>
  <p>Teachers: there is a <a href="https://github.com/Arham-Begani/touch-twice/blob/main/docs/CLASSROOM.md">20-minute lesson plan</a>.</p>
  <h3>What we simplified</h3>
  <ul>
    <li>A flytrap has no neurons. The two share a rule, not a nervous system.</li>
    <li>We gave the nerve cell the plant's threshold so only the clock differs. Real nerve cells usually need many small signals, and their memory ranges from a few milliseconds to over 50.</li>
    <li>Traps vary. In our data the typical 25 °C trap still shut at a 60 second gap; in a 2020 lab study half stopped responding at about 31 seconds. Leaf age, light and season all matter.</li>
    <li>The strength of heat's effect is only loosely known. Our best fit is ×1.51 for every 10 °C, but anything from ×1.2 to ×1.8 fits nearly as well. The waiting times at each temperature are estimates.</li>
    <li>All six hairs are equal here. In the 2006 study the memory faded faster when two different hairs were touched than when the same hair was touched twice.</li>
    <li>One touch is not always one signal. A slow push on one hair can set off two signals and shut the trap. In the 2006 study about 3 in 100 traps shut after a single touch at 15 °C, and about 14 at 25 °C.</li>
    <li>The six measured values were read off a printed graph by a later author, whose paper is a preprint. Three of them also appear in the 2006 text.</li>
  </ul>
  <h3>Sources</h3>
  <ul>
    <li>Molis, Patten and Weidner (2006). The time memory of the Venus flytrap. <a href="https://doi.org/10.55360/cpn354.am788">Carnivorous Plant Newsletter 35(4)</a>. The experiment on the Check us screen.</li>
    <li>Suda et al. (2020). Calcium dynamics during trap closure. <a href="https://doi.org/10.1038/s41477-020-00773-1">Nature Plants 6</a>. Shows the memory is a fading calcium signal.</li>
    <li>Burri et al. (2020). A single touch can provide sufficient mechanical stimulation to trigger Venus flytrap closure. <a href="https://doi.org/10.1371/journal.pbio.3000740">PLOS Biology</a>.</li>
    <li>Rahman (2026). <a href="https://www.preprints.org/manuscript/202610.1154">Preprint</a>, not peer reviewed. Source of the digitised values and the 33 second calcium decay time.</li>
    <li>Eliasmith lab. <a href="https://www.compneuro.uwaterloo.ca/research/constants-constraints/membrane-time-constant-tau_rc.html">Membrane time constants of nerve cells</a>.</li>
    <li>Slominski (2014). <a href="https://hdl.handle.net/10365/27280">Drawing on student knowledge in human anatomy and physiology</a>. Before being taught it, 11 of 311 students could draw how nerve signals add up.</li>
    <li>Crouch, Fagen, Callan and Mazur (2004). Classroom demonstrations: learning tools or entertainment? <a href="https://doi.org/10.1119/1.1707018">American Journal of Physics 72</a>. Why we ask you to guess first.</li>
  </ul>
  <h3>How it was made</h3>
  <p><a href="./film.mp4">Watch the film</a> (2 minutes 25 seconds).</p>
  <p>By Arham Begani, a student in Bengaluru, in December 2026. Claude, an AI assistant, wrote most of the code and helped with the research and words. The plant, fly and nerve cell are drawn by code. Built with three.js. Type is Bricolage Grotesque and Atkinson Hyperlegible Next.</p>
`;
