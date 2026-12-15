/* Site content. Edit this file to update the profile, publications and projects.
   Every publication has an `id`; its explainer page is work.html?id=<id>.
   figs: at most two figures per paper. The first is the key figure (list thumbnail and the
   top of the paper page). Captions get a credit line automatically: "© <year> IEEE" or
   "© <year> American Geophysical Union" once the paper has a DOI, otherwise "From the
   authors' manuscript". Keep `publisher` up to date when a paper is accepted. */

window.PROFILE = {
  name: "Seksan Eiadkaew",
  honorific: "Ph.D.",
  role: "Radar Systems & Intelligent RF Sensing",
  affiliation: "Research Center of Innovation Digital and Electromagnetic Technology (iDEMT), King Mongkut's University of Technology North Bangkok",
  location: "Bangkok, Thailand",
  email: "seksan.eiadkaew@gmail.com",
  cv: "assets/docs/CV-Seksan-Eiadkaew.pdf",
  // Add your profile links here; empty ones are hidden.
  links: {
    scholar: "",
    orcid: "",
    linkedin: "",
    github: ""
  }
};

window.PUBS = [
  {
    id: "uav-ghost-suppression",
    short: "Ghost-target suppression",
    publisher: "IEEE",
    figs: [{ src: "assets/fig/ghost-1.jpg", cap: "Radar operation: walls and the ground create ghost targets around the UAV" }, { src: "assets/fig/ghost-4.jpg", cap: "Predicted ghosts (green) and the real UAV (red) in 3-D" }],
    type: "journal",
    year: 2026,
    title: "UAV Localization With Ghost-Target Suppression Using Scanning FMCW Radar and Integrated Deep Neural Networks",
    authors: ["S. Eiadkaew", "A. Boonpoonga", "K. Athikulwongse", "D. Torrungrueng"],
    venue: "IEEE Sensors Journal",
    venueShort: "IEEE Sensors J.",
    detail: "vol. 26, no. 16, pp. 24360–24372, Aug. 2026",
    doi: "10.1109/JSEN.2026.3706187",
    viz: "ghost",
    oneLine: "Removes the ‘ghost’ drones that walls and the ground create in radar images, so only the real UAV remains.",
    tags: ["X-band FMCW", "PW-MLP", "LSTM", "Urban sensing"],
    metrics: [
      { v: "0.9264", l: "UAV localization F1" },
      { v: "0.9144", l: "Building localization F1" },
      { v: "11", l: "Point features" }
    ],
    abstract: "Outdoor radar surveillance is challenged by wall and ground multipaths that produce ghost targets and mask small UAVs. A pointwise multilayer perceptron, trained once on synthetic building point clouds generated from commercial map footprints, separates building from non-building points without local surveying or extra sensors. An LSTM then reads short 3-D motion sequences of the remaining points and separates real UAV trajectories from ghost responses. At an unseen urban site with five radar placements and three UAV flights, the framework suppresses ghosts and recovers stable UAV trajectories."
  },
  {
    id: "urban-boundary-estimation",
    short: "Urban boundary estimation",
    publisher: "AGU",
    figs: [{ src: "assets/fig/bound-1.jpg", cap: "Detection framework, from IF signal to drone decision" }, { src: "assets/fig/bound-4.jpg", cap: "Point clusters and their estimated boundaries in the azimuth-range map" }],
    type: "journal",
    year: 2026,
    title: "Environmental Boundary Estimation of Urban Areas Using FMCW Radar With Data Clustering for UAV Detection",
    authors: ["S. Eiadkaew", "A. Boonpoonga", "L. Bannawat", "K. Athikulwongse", "D. Torrungrueng"],
    venue: "Radio Science",
    venueShort: "Radio Science",
    detail: "vol. 61, e2025RS008392, 2026",
    doi: "10.1029/2025RS008392",
    viz: "boundary",
    oneLine: "Draws a boundary around buildings and other static clutter, then flags anything outside it as a possible UAV, without using Doppler.",
    tags: ["X-band 9.95–10.03 GHz", "Adaptive DBSCAN", "Convex hull", "Non-Doppler"],
    metrics: [
      { v: "X-band", l: "Rotating scan radar" },
      { v: "β-hull", l: "Expanded clutter boundary" },
      { v: "0 Hz", l: "Works without Doppler" }
    ],
    abstract: "Buildings and other static structures create clutter that hides UAVs, and Doppler-based methods struggle when a UAV moves slowly. This work presents a non-Doppler scattering-point framework on an X-band FMCW radar with a rotating platform for azimuth scanning. Azimuth-range maps are clustered with adaptive DBSCAN, and a β-expanded convex hull estimates the environmental boundary, reducing false detections from static clutter. Field experiments across several elevation angles in an urban setting show consistent detection of slow-moving UAVs."
  },
  {
    id: "uav-detection-classification",
    short: "Two-stage UAV classification",
    publisher: "IEEE",
    figs: [{ src: "assets/fig/cls-1.jpg", cap: "Two-stage method: environmental boundary first, then LSTM classification" }, { src: "assets/fig/cls-3.jpg", cap: "UAV points (red) found outside the environmental boundary" }],
    type: "journal",
    year: 2025,
    title: "UAV Detection and Classification in Complex Environments Using Radar and Combined Machine-Learning Approaches",
    authors: ["S. Eiadkaew", "A. Boonpoonga", "K. Athikulwongse", "K. Kaemarungsi", "D. Torrungrueng"],
    venue: "IEEE Transactions on Microwave Theory and Techniques",
    venueShort: "IEEE T-MTT",
    detail: "vol. 73, no. 8, pp. 5457–5470, Aug. 2025",
    doi: "10.1109/TMTT.2025.3551626",
    viz: "classify",
    oneLine: "A two-stage method: cluster the static scene, then let an LSTM recognise UAVs by how their points move over time.",
    tags: ["Scanning FMCW", "HDBSCAN", "Convex hull", "LSTM"],
    award: "Related poster: Student Poster Award, AWAP 2025",
    metrics: [
      { v: "94.69%", l: "F1 score" },
      { v: "2-stage", l: "Clustering, then LSTM" },
      { v: "0 Hz", l: "Works for near-zero Doppler" }
    ],
    abstract: "Detecting UAVs is hard in urban areas with heavy environmental clutter. In the first stage, azimuth-range scattering points from a scanning FMCW radar are clustered with HDBSCAN, and a convex hull marks static clutter zones. In the second stage, an LSTM network analyses the points outside these boundaries and classifies UAVs from their trajectory patterns. Unlike Doppler-based methods, the approach works for slow UAVs with near-zero Doppler shift, and outperforms conventional methods in precision and clutter handling."
  },
  {
    id: "har-pole-domain",
    short: "Activity recognition on the edge",
    publisher: "IEEE",
    figs: [{ src: "assets/fig/har-2.jpg", cap: "Micro-Doppler signatures of the four activities at 60 GHz" }, { src: "assets/fig/har-1.jpg", cap: "Framework: range profiling, pole-domain Doppler extraction and a light classifier" }],
    type: "journal",
    status: "In revision",
    year: 2026,
    title: "A Lightweight Human Activity Recognition Framework Using Pole-Domain and Zero-Doppler Features for Edge mmWave Radar",
    authors: ["S. Eiadkaew", "A. Boonpoonga", "D. Torrungrueng"],
    venue: "IEEE Internet of Things Journal",
    venueShort: "IEEE IoT J.",
    detail: "In revision",
    doi: "",
    viz: "har",
    oneLine: "Recognises walking, sitting, lying and falling on a Raspberry Pi, using a quarter of the data a CNN needs.",
    tags: ["60 GHz mmWave", "Matrix pencil", "Edge AI", "Fall detection"],
    metrics: [
      { v: "95.00%", l: "Accuracy (CNN baseline 82.08%)" },
      { v: "¼", l: "Data volume of the CNN" },
      { v: "RPi 5", l: "Runs in real time" }
    ],
    abstract: "Raw mmWave radar data exceeds what a typical IoT uplink can carry, so recognition has to run on the node and the data volume matters as much as accuracy. Instead of collapsing frames into Doppler-time images, the framework extracts the poles of the slow-time signal with the matrix pencil method and describes static and moving range profiles, deliberately keeping the zero-Doppler component that separates held postures. On 500 recordings it reaches 95.00% accuracy with one-fourth the data of a CNN baseline (82.08%), keeps 92.34% at only 8 chirps per frame, and runs on a Raspberry Pi 5 within the real-time budget."
  },
  {
    id: "heart-rate-viterbi",
    short: "Contactless heart rate",
    publisher: "IEEE",
    figs: [{ src: "assets/fig/hr-1.jpg", cap: "Setup and the H-CATS processing chain" }, { src: "assets/fig/hr-3.jpg", cap: "Heart-rate tracking compared with ECG ground truth" }],
    type: "conference",
    year: 2026,
    title: "Robust mmWave Radar Heart Rate Estimation via Continuity-Constrained Viterbi Tracking",
    authors: ["S. Eiadkaew", "A. Boonpoonga", "N. Shutimarrungson"],
    venue: "International Symposium on Antennas and Propagation (ISAP 2026)",
    venueShort: "ISAP 2026",
    detail: "Chengdu, China, Oct. 2026",
    doi: "",
    viz: "heart",
    oneLine: "Tracks heart rate as the smoothest path through the radar spectrogram, so breathing harmonics can no longer fool it.",
    tags: ["60 GHz MIMO", "Vital signs", "Viterbi", "Contactless"],
    metrics: [
      { v: "10.15", l: "MAE in BPM (FFT: 11.46)" },
      { v: "24.7%", l: "Outlier rate (FFT: 29.4%)" },
      { v: "110", l: "Subjects validated" }
    ],
    abstract: "FFT-based heart-rate estimation from mmWave radar often locks onto a breathing harmonic that falls inside the heart-rate band. A common fix runs variational mode decomposition only when a collision is predicted, but this gate triggers in 85–96% of windows and its gain reverses under motion. H-CATS instead picks the best MIMO channel each window and tracks heart rate as the lowest-cost path through the FFT spectrogram, with no decomposition. On 206 records from 110 subjects it lowers MAE from 11.46 to 10.15 BPM and never regresses under motion; a causal variant needs only 10 s of latency."
  },
  {
    id: "fr4-metasurface",
    short: "FR-4 metasurface",
    publisher: "IEEE",
    figs: [{ src: "assets/fig/ris-3.jpg", cap: "The goal: a metasurface on the wall lets the radar sense around a corner" }, { src: "assets/fig/ris-1.jpg", cap: "The reflective metasurface array on FR-4" }],
    type: "conference",
    year: 2026,
    title: "A Design Study of a Low-Cost FR-4 Reflective Metasurface for X-band Anomalous Reflection",
    authors: ["S. Prengsri", "A. Boonpoonga", "S. Eiadkaew", "N. Shutimarrungson"],
    venue: "International Symposium on Antennas and Propagation (ISAP 2026)",
    venueShort: "ISAP 2026",
    detail: "Chengdu, China, Oct. 2026",
    doi: "",
    viz: "ris",
    oneLine: "A cheap FR-4 metasurface that bends an X-band reflection away from the mirror angle, a first step toward radar that sees around corners.",
    tags: ["Metasurface", "RIS", "X-band", "FR-4"],
    metrics: [
      { v: "X-band", l: "Operating band" },
      { v: "FR-4", l: "Low-cost substrate" },
      { v: "NLOS", l: "Target application" }
    ],
    abstract: "A design study of a reflective metasurface on low-cost FR-4 substrate that steers an incoming X-band wave into an anomalous (non-specular) direction. The work is part of a path toward reconfigurable intelligent surfaces that extend radar coverage into non-line-of-sight regions."
  },
  {
    id: "indoor-motion-analysis",
    short: "Fan or curtain?",
    publisher: "IEEE",
    figs: [{ src: "assets/fig/mo-2.jpg", cap: "Test room: 60 GHz radar, two fans and a curtain" }, { src: "assets/fig/mo-3.jpg", cap: "Point-cloud clusters and their autocorrelation peak strength" }],
    type: "conference",
    year: 2025,
    title: "A Study on the Motion Analysis of Indoor Moving Object Using mmWave-FMCW Radar",
    authors: ["S. Eiadkaew", "N. Shutimarrungson", "K. Athikulwongse", "A. Boonpoonga"],
    venue: "ECTI-CON 2025",
    venueShort: "ECTI-CON 2025",
    detail: "Bangkok, Thailand, 2025, pp. 1–5",
    doi: "10.1109/ECTI-CON64996.2025.11100381",
    viz: "periodic",
    oneLine: "Tells a spinning fan from a swaying curtain by how regular its motion is, cutting false alarms in smart homes.",
    tags: ["mmWave", "Point cloud", "k-means", "Autocorrelation"],
    metrics: [
      { v: "k-means", l: "Point-cloud clustering" },
      { v: "ACF", l: "Peak-strength test" },
      { v: "Fan vs curtain", l: "Periodic vs non-periodic" }
    ],
    abstract: "Fans and curtains are common sources of false detections for radar in smart homes. Point clouds from an mmWave FMCW radar are segmented with k-means, and the autocorrelation peak strength of each cluster separates periodic motion (fans, high peaks) from non-periodic motion (curtains, low peaks). Experiments with a single fan, a single curtain, and two fans with a curtain in the same room confirm the approach."
  },
  {
    id: "restricted-area-surveillance",
    short: "Restricted-area alarm",
    publisher: "IEEE",
    figs: [{ src: "assets/fig/su-1.jpg", cap: "Test room, control area and radar position" }, { src: "assets/fig/su-3.jpg", cap: "Detected points inside the control area" }],
    type: "conference",
    year: 2024,
    title: "A Surveillance System Utilizing mmWave-FMCW Radar for Restricted Control Area",
    authors: ["N. Shutimarrungson", "S. Eiadkaew", "A. Boonpoonga", "K. Athikulwongse", "S. Chalermwisutkul"],
    venue: "ECTI-CON 2024",
    venueShort: "ECTI-CON 2024",
    detail: "Khon Kaen, Thailand, 2024, pp. 1–4",
    doi: "10.1109/ECTI-CON60892.2024.10594861",
    viz: "zone",
    oneLine: "A 60 GHz radar watches a restricted zone and raises an alarm when a person walks in, with no camera.",
    tags: ["60–64 GHz", "IWR6843AOP", "People tracking", "Point cloud"],
    metrics: [
      { v: "76.9%", l: "Best accuracy" },
      { v: "4", l: "Walking scenarios" },
      { v: "60 GHz", l: "TI mmWave sensor" }
    ],
    abstract: "A surveillance system for restricted control areas uses a TI IWR6843AOPEVM mmWave radar (60–64 GHz) that provides point-cloud and Doppler information. Walking paths were tested in four scenarios in the laboratory, and confusion matrices show accuracy of up to 76.9%. Most errors come from multipath caused by static objects in the room."
  },
  {
    id: "spectrogram-positioning",
    short: "Cleaner range tracks",
    publisher: "IEEE",
    figs: [{ src: "assets/fig/sp-3.jpg", cap: "After envelope and normalization: one clear range track" }, { src: "assets/fig/sp-2.jpg", cap: "Before: the raw spectrogram with multipath echoes" }],
    type: "conference",
    year: 2024,
    title: "FMCW Radar-Based Enhancing Moving Target Positioning Accuracy in Spectrogram Mapping",
    authors: ["N. Shutimarrungson", "S. Eiadkaew", "A. Boonpoonga", "K. Athikulwongse", "S. Chalermwisutkul"],
    venue: "ECTI-CON 2024",
    venueShort: "ECTI-CON 2024",
    detail: "Khon Kaen, Thailand, 2024, pp. 1–4",
    doi: "10.1109/ECTI-CON60892.2024.10594999",
    viz: "spectro",
    oneLine: "Cleans multipath echoes out of the radar spectrogram so a moving drone’s distance can be read as one clear line.",
    tags: ["10 GHz FMCW", "Envelope detection", "Normalization", "GNSS-verified"],
    metrics: [
      { v: "10 GHz", l: "FMCW radar" },
      { v: "2-step", l: "Envelope + normalization" },
      { v: "GNSS", l: "Ground-truth range check" }
    ],
    abstract: "Multiple reflections make the intermediate-frequency signal of a 10 GHz FMCW radar hard to read and create ambiguous distances. Enveloping and normalizing the IF signal extracts the maximum-amplitude peak that belongs to the target. Tests with a drone flying away from the radar, verified with a GSM-015 GNSS speed meter, show clearer spectrograms and accurate positioning."
  },
  {
    id: "fmcw-drone-radar-design",
    short: "10 GHz radar design",
    publisher: "IEEE",
    figs: [{ src: "assets/fig/de-1.jpg", cap: "Parabolic antenna and radar in the anechoic chamber" }, { src: "assets/fig/de-3.jpg", cap: "IF spectrum of the drone target" }],
    type: "conference",
    year: 2022,
    title: "Design and Experiment of FMCW Radar System for Drone Detection",
    authors: ["S. Eiadkaew", "A. Boonpoonga", "K. Phaebua", "K. Athikulwongse", "N. Shutimarrungson"],
    venue: "ITC-CSCC 2022",
    venueShort: "ITC-CSCC 2022",
    detail: "Phuket, Thailand, 2022, pp. 685–688",
    doi: "10.1109/ITC-CSCC55581.2022.9895083",
    viz: "chirp",
    oneLine: "Building a 10 GHz radar from the ground up: a triangle chirp goes out, the echo comes back, and the frequency gap gives the range.",
    tags: ["10 GHz", "VCO 76 MHz", "Parabolic antenna", "Anechoic chamber"],
    metrics: [
      { v: "10 GHz", l: "Operating frequency" },
      { v: "300 kHz", l: "Triangle modulation" },
      { v: "76 MHz", l: "VCO bandwidth" }
    ],
    abstract: "An X-band FMCW radar operating at 10 GHz was designed and tested in an anechoic chamber with a metal plate and a commercial drone as targets. A 300 kHz triangle control signal drives a VCO with 76 MHz bandwidth, a high-frequency mixer extracts the IF of the target, and a high-gain parabolic antenna extends detection range. The system locates the targets correctly, and each target produces a distinct radar spectrum."
  }
];

window.AREAS = [
  {
    title: "Drone detection in cluttered cities",
    text: "In-house X-band scanning FMCW radar, with clustering and deep learning to find slow UAVs among buildings, ground clutter and multipath ghosts.",
    papers: ["uav-ghost-suppression", "urban-boundary-estimation", "uav-detection-classification", "spectrogram-positioning"]
  },
  {
    title: "Human sensing at 60 GHz",
    text: "mmWave MIMO radar that recognises activities and falls, watches restricted areas and tracks heart rate without contact, with models small enough for an edge device.",
    papers: ["har-pole-domain", "heart-rate-viterbi", "indoor-motion-analysis", "restricted-area-surveillance"]
  },
  {
    title: "Radar hardware and metasurfaces",
    text: "The radar front-ends behind every experiment, and low-cost reflective metasurfaces that steer radar energy toward targets with no line of sight.",
    papers: ["fmcw-drone-radar-design", "fr4-metasurface"]
  }
];

window.PROJECTS = [
  { year: 2025, title: "Design and Development of a Radar System for Drone Detection and Classification from Interference", funder: "NBTC" },
  { year: 2025, title: "Condition Assessment and Early Fault Warning System for Power Transformers Using AI", funder: "PEA" },
  { year: 2024, title: "FMCW Radar for Target Detection for Coastal and Air Defense", funder: "NRCT" },
  { year: 2022, title: "Radar Research for Drone Detection to Prevent Unauthorized Drone Flights", funder: "NBTC" },
  { year: 2022, title: "Unobtrusive Radar-based Fall Detection with Real-time Mobile Alerts for Elderly and Patients", funder: "DE Fund" },
  { year: 2021, title: "Radar-Based Explosive Detection Under Railways for Security in the Southern Border Provinces", funder: "NRCT" }
];

window.TIMELINE = [
  { when: "2026", what: "Ph.D. in Electrical Engineering", where: "King Mongkut's University of Technology North Bangkok", note: "NSTDA–KMUTNB doctoral scholarship" },
  { when: "Jan to Mar 2026", what: "Technical trainee, microwave hardware for superconducting quantum computers", where: "G-QuAT, AIST, Japan", note: "Cryogenic RF measurement, GCPW attenuators" },
  { when: "2022", what: "M.Eng. in Electrical Engineering", where: "King Mongkut's University of Technology North Bangkok", note: "NSTDA–KMUTNB master's scholarship" },
  { when: "2019 to 2020", what: "Inspection Engineer", where: "Mitsubishi Electric Consumer Products (Thailand)", note: "" },
  { when: "2019", what: "B.Eng. in Electrical Engineering", where: "King Mongkut's Institute of Technology Ladkrabang", note: "Second-Class Honors" }
];

window.HONORS = [
  { year: 2025, title: "Student Poster Award", note: "Asian Workshop on Antennas and Propagation (AWAP 2025), Hanoi, Vietnam. Poster: “Robust UAV Detection in Cluttered Environments Using FMCW Radar and Combined Machine Learning Approaches”" },
  { year: 2022, title: "Doctoral scholarship", note: "High-Quality Research in Science and Technology Graduate Development Project, NSTDA–KMUTNB" },
  { year: 2020, title: "Master's scholarship", note: "High-Quality Research Graduate Development Scholarship Project in Science and Technology, NSTDA–KMUTNB" }
];
