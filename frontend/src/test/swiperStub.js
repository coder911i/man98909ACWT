import React from "react";

// swiper v14 exposes its entry points as ESM only ("swiper-react.mjs"), which
// Jest's CommonJS transform cannot load. The app itself is unaffected — webpack
// handles ESM — but any test that mounts a component using a carousel needs a
// stand-in. These render their children so the content stays assertable.

export const Swiper = ({ children }) => <div data-testid="swiper">{children}</div>;

export const SwiperSlide = ({ children }) => (
  <div data-testid="swiper-slide">{children}</div>
);

// Module objects passed to Swiper's `modules` prop; they are never used by the stub.
export const Autoplay = {};
export const Navigation = {};
export const Pagination = {};
export const EffectCoverflow = {};
export const FreeMode = {};

export default Swiper;
