import shapeArrowSvg from "../../assets/svg/shapes/shape_arrow.svg?raw";
import shapeBalloonRedSvg from "../../assets/svg/shapes/shape_balloon_red.svg?raw";
import shapeCapsuleSvg from "../../assets/svg/shapes/shape_capsule.svg?raw";
import shapeChevronSvg from "../../assets/svg/shapes/shape_chevron.svg?raw";
import shapeCircleSvg from "../../assets/svg/shapes/shape_circle.svg?raw";
import shapeCloudBlueSvg from "../../assets/svg/shapes/shape_cloud_blue.svg?raw";
import shapeCrescentSvg from "../../assets/svg/shapes/shape_crescent.svg?raw";
import shapeCrossSvg from "../../assets/svg/shapes/shape_cross.svg?raw";
import shapeCubeSvg from "../../assets/svg/shapes/shape_cube.svg?raw";
import shapeDiamondSvg from "../../assets/svg/shapes/shape_diamond.svg?raw";
import shapeHeartSvg from "../../assets/svg/shapes/shape_heart.svg?raw";
import shapeHexagonSvg from "../../assets/svg/shapes/shape_hexagon.svg?raw";
import shapeLeafGreenSvg from "../../assets/svg/shapes/shape_leaf_green.svg?raw";
import shapeOctagonSvg from "../../assets/svg/shapes/shape_octagon.svg?raw";
import shapeOvalSvg from "../../assets/svg/shapes/shape_oval.svg?raw";
import shapeParallelogramSvg from "../../assets/svg/shapes/shape_parallelogram.svg?raw";
import shapePentagonSvg from "../../assets/svg/shapes/shape_pentagon.svg?raw";
import shapePlusSvg from "../../assets/svg/shapes/shape_plus.svg?raw";
import shapeRectangleSvg from "../../assets/svg/shapes/shape_rectangle.svg?raw";
import shapeRingSvg from "../../assets/svg/shapes/shape_ring.svg?raw";
import shapeSectorSvg from "../../assets/svg/shapes/shape_sector.svg?raw";
import shapeSemicircleSvg from "../../assets/svg/shapes/shape_semicircle.svg?raw";
import shapeSquareSvg from "../../assets/svg/shapes/shape_square.svg?raw";
import shapeStarSvg from "../../assets/svg/shapes/shape_star.svg?raw";
import shapeSunYellowSvg from "../../assets/svg/shapes/shape_sun_yellow.svg?raw";
import shapeTeardropSvg from "../../assets/svg/shapes/shape_teardrop.svg?raw";
import shapeTrapezoidSvg from "../../assets/svg/shapes/shape_trapezoid.svg?raw";
import shapeTriangleSvg from "../../assets/svg/shapes/shape_triangle.svg?raw";
import type { ArtGroup } from "./types";

/**
 * The 24 solid shapes drawn by Shape Sorter, Pattern Builder, Color Match,
 * Odd One Out and How Many?, plus four Color Match second objects
 * (`shape_balloon_red`, `shape_cloud_blue`, `shape_sun_yellow`,
 * `shape_leaf_green`) whose fills equal their colour's swatch. The six added
 * shapes are original geometric art authored in-repo and sized through
 * `textureTiers.ts` (card tier by default).
 */
export const shapes: ArtGroup = Object.freeze({
  id: "shapes",
  assets: Object.freeze([
    { key: "shape_circle", svg: shapeCircleSvg },
    { key: "shape_square", svg: shapeSquareSvg },
    { key: "shape_triangle", svg: shapeTriangleSvg },
    { key: "shape_star", svg: shapeStarSvg },
    { key: "shape_heart", svg: shapeHeartSvg },
    { key: "shape_crescent", svg: shapeCrescentSvg },
    { key: "shape_arrow", svg: shapeArrowSvg },
    { key: "shape_diamond", svg: shapeDiamondSvg },
    { key: "shape_hexagon", svg: shapeHexagonSvg },
    { key: "shape_octagon", svg: shapeOctagonSvg },
    { key: "shape_oval", svg: shapeOvalSvg },
    { key: "shape_pentagon", svg: shapePentagonSvg },
    { key: "shape_plus", svg: shapePlusSvg },
    { key: "shape_rectangle", svg: shapeRectangleSvg },
    { key: "shape_ring", svg: shapeRingSvg },
    { key: "shape_semicircle", svg: shapeSemicircleSvg },
    { key: "shape_teardrop", svg: shapeTeardropSvg },
    { key: "shape_trapezoid", svg: shapeTrapezoidSvg },
    { key: "shape_cube", svg: shapeCubeSvg },
    { key: "shape_cross", svg: shapeCrossSvg },
    { key: "shape_chevron", svg: shapeChevronSvg },
    { key: "shape_capsule", svg: shapeCapsuleSvg },
    { key: "shape_sector", svg: shapeSectorSvg },
    { key: "shape_parallelogram", svg: shapeParallelogramSvg },
    { key: "shape_balloon_red", svg: shapeBalloonRedSvg },
    { key: "shape_cloud_blue", svg: shapeCloudBlueSvg },
    { key: "shape_sun_yellow", svg: shapeSunYellowSvg },
    { key: "shape_leaf_green", svg: shapeLeafGreenSvg },
  ]),
});
