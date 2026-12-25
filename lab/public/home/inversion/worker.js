import { SCENES } from "./scene.js";
import { train } from "./school.js";
onmessage = e => postMessage(train(SCENES[e.data.kind], e.data.start));
