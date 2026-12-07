// Compile-only check that the published types match how the API is used.
import postdeck, { start, validate, type PostdeckProblem } from "@chrisdeso/postdeck";

postdeck.init(document.querySelector("article") ?? undefined);
start(2);
postdeck.go(3, -1);
const problems: PostdeckProblem[] = validate();
problems.forEach((p) => p.code.startsWith("PD") && p.fix);
const n: number = window.postdeck.index + postdeck.slides.length;
document.querySelector("article")!.addEventListener("postdeck:change", (e) => e.detail.slide.scrollTop + e.detail.step + n);
document.addEventListener("postdeck:enter", (e) => e.detail.slide.id + e.detail.index);
void postdeck.print();
