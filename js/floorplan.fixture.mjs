// A made-up drawing for tests: two rooms, one door between them, one window, one radiator line and a title block.
export function syntheticDxf({ title = "Draughtsman title block" } = {}) {
  const out = ["0", "SECTION", "2", "ENTITIES"];
  const add = (type, layer, ...pairs) => out.push("0", type, "8", layer, ...pairs.map(String));
  const line = (layer, x0, y0, x1, y1) => add("LINE", layer, 10, x0, 20, y0, 11, x1, 21, y1);
  // corners in DXF order: 1, 2, 4, 3
  const solid = (x0, y0, x1, y1) => add("SOLID", "A-WALL", 10, x0, 20, y0, 11, x1, 21, y0, 12, x0, 22, y1, 13, x1, 23, y1);
  const text = (x, y, height, value) => add("TEXT", "A-ROOM", 10, x, 20, y, 40, height, 1, value);
  const rect = (layer, x0, y0, x1, y1) => { line(layer, x0, y0, x1, y0); line(layer, x1, y0, x1, y1); line(layer, x1, y1, x0, y1); line(layer, x0, y1, x0, y0); };
  solid(0, 0, 100, 3200);
  solid(5100, 0, 5200, 3200);
  solid(100, 3100, 5100, 3200);
  solid(100, 0, 1000, 100);
  solid(2000, 0, 5100, 100);
  solid(3000, 100, 3100, 1000);
  solid(3000, 1900, 3100, 3100);
  rect("A-ROOM-OUTLINE", 100, 100, 3000, 3100);
  rect("A-ROOM-OUTLINE", 3100, 100, 5100, 3100);
  text(900, 1700, 190, "Studio");
  text(900, 1450, 140, "8,4 m\xb2");
  text(3600, 1700, 190, "Hal");
  text(3600, 1450, 140, "5,6 m\xb2");
  text(3600, 600, 165, "CV");
  text(0, 4000, 170, title);
  // door in the wall between them: hinge at the bottom of the opening, leaf drawn open towards the Studio
  line("A-DOOR", 3000, 1000, 2150, 1000);
  add("ARC", "A-DOOR", 10, 3000, 20, 1000, 40, 850, 50, 90, 51, 180);
  rect("A-WINDOW", 1000, 20, 2000, 70);
  line("W-RADIATOR", 1000, 150, 2000, 150);
  out.push("0", "ENDSEC", "0", "EOF");
  return out.join("\r\n") + "\r\n";
}
