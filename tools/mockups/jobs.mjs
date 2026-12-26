// Every mockup photo: which scene, which designs, which background colour.
const H = "assets/projects/NEW/Web/Heroes/", F = "tools/mockups/faces/", web = (name, file, wall) => ({ name, scene: "laptop", art: [H + file], wall });
const f = (...ids) => ids.map((i) => F + i + ".webp"), cards = (name, art, wall) => ({ name, scene: "cards", art: f(...art), wall }), posters = (name, art, wall, more) => ({ name, scene: "posters", art: f(...art), wall, ...more }), phones = (name, art, wall) => ({ name, scene: "phones", art: f(...art), wall });
export const jobs = [
  web("eindproject", "Eindproject.png", "#8f7cc4"), web("uptx", "UPTX nieuwe website.png", "#cbbfe8"), web("feline", "poezenhotel feline.png", "#d9c9ee"), web("francais-web", "Francais at Work.png", "#e8a08c"),
  web("studio-linea", "Studio Linea.png", "#7fb6d2"), web("gedeon-richter", "Gedeon Richter pro.png", "#9fc3e6"), web("curendis", "Curendis.png", "#d9c4b4"), { ...web("june20-web", "", "#efb3d8"), art: ["assets/projects/NEW/Web/JUNE20/Headers/Wireframe - 4.png"] },
  cards("wuustwezel-cards", ["niks-a", "niks-b"], "#b9cf9f"), posters("wuustwezel-posters", ["niks-p1", "niks-p2"], "#e9e5da"),
  cards("studio-linea-cards", ["linea-a", "linea-b"], "#8fbcd0"), posters("studio-linea-posters", ["linea-p1", "linea-p2"], "#dfe5ea"),
  cards("francais-cards", ["faw-a", "faw-b"], "#efc4b2"), posters("francais-posters", ["faw-p1", "faw-p2"], "#ece4d8"),
  cards("flipper-cards", ["flip-b", "flip-a"], "#a9d6ee"), posters("flipper-posters", ["flip-p1", "flip-p2"], "#eef1f0"),
  cards("de-schakel-cards", ["sch-a", "sch-b"], "#b4d98f"), posters("de-schakel-posters", ["sch-p1", "sch-p2"], "#e8e9dd"),
  { name: "oscare-posters", scene: "posters", ratio: 1.2, art: ["assets/projects/NEW/Brand/Oscare/Banners/Banner B.1.png", "assets/projects/NEW/Brand/Oscare/Banners/Banner B.2.png"], wall: "#e6ddcc" }, phones("oscare-phones", ["os-1", "os-2", "os-3"], "#f0c46c"),
  phones("stromer", ["st-1", "st-2", "st-3"], "#d98a86"), phones("thomas-more", ["tm-1", "tm-2", "tm-3"], "#8fc3c4"), phones("june20-social", ["ju-1", "ju-2", "ju-3"], "#eaa9d3"), phones("school-motion", ["tm-1", "co-1", "ju-2"], "#c9a3a0"),
];
