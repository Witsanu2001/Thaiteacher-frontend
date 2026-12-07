import { useLayoutEffect } from "react";

let viewportUsers = 0;
let stopViewport: (() => void) | undefined;

export function useModalViewport() {
  useLayoutEffect(() => {
    if (viewportUsers++ === 0) {
      const viewport = window.visualViewport;
      const update = () => {
        const style = document.documentElement.style;
        style.setProperty("--modal-top", `${viewport?.offsetTop ?? 0}px`);
        style.setProperty("--modal-left", `${viewport?.offsetLeft ?? 0}px`);
        style.setProperty("--modal-height", `${viewport?.height ?? window.innerHeight}px`);
        style.setProperty("--modal-width", `${viewport?.width ?? window.innerWidth}px`);
      };
      update();
      viewport?.addEventListener("resize", update);
      viewport?.addEventListener("scroll", update);
      window.addEventListener("resize", update);
      stopViewport = () => {
        viewport?.removeEventListener("resize", update);
        viewport?.removeEventListener("scroll", update);
        window.removeEventListener("resize", update);
        for (const key of ["top", "left", "height", "width"]) document.documentElement.style.removeProperty(`--modal-${key}`);
      };
    }
    return () => { if (--viewportUsers === 0) { stopViewport?.(); stopViewport = undefined; } };
  }, []);
}

