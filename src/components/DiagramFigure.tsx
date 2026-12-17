import React, { useMemo } from "react";

interface DiagramFigureProps {
  svg?: string;
  caption?: string;
}

const ALLOWED_TAGS = new Set([
  "svg",
  "g",
  "path",
  "rect",
  "circle",
  "ellipse",
  "line",
  "polyline",
  "polygon",
  "text",
  "tspan",
  "defs",
  "marker",
  "lineargradient",
  "radialgradient",
  "stop",
  "pattern",
  "clippath",
  "title",
  "desc",
  "use",
]);

const ATTR_MAP: Record<string, string> = {
  viewbox: "viewBox",
  xmlns: "xmlns",
  "stroke-width": "strokeWidth",
  "stroke-dasharray": "strokeDasharray",
  "stroke-dashoffset": "strokeDashoffset",
  "stroke-linecap": "strokeLinecap",
  "stroke-linejoin": "strokeLinejoin",
  "stroke-opacity": "strokeOpacity",
  "fill-opacity": "fillOpacity",
  "fill-rule": "fillRule",
  "clip-rule": "clipRule",
  "clip-path": "clipPath",
  "text-anchor": "textAnchor",
  "dominant-baseline": "dominantBaseline",
  "alignment-baseline": "alignmentBaseline",
  "font-family": "fontFamily",
  "font-size": "fontSize",
  "font-weight": "fontWeight",
  "font-style": "fontStyle",
  "letter-spacing": "letterSpacing",
  "marker-end": "markerEnd",
  "marker-start": "markerStart",
  "marker-mid": "markerMid",
  markerwidth: "markerWidth",
  markerheight: "markerHeight",
  markerunits: "markerUnits",
  refx: "refX",
  refy: "refY",
  "stop-color": "stopColor",
  "stop-opacity": "stopOpacity",
  gradientunits: "gradientUnits",
  gradienttransform: "gradientTransform",
  patternunits: "patternUnits",
  preserveaspectratio: "preserveAspectRatio",
};

const ALLOWED_PLAIN_ATTRS = new Set([
  "id",
  "d",
  "x",
  "y",
  "x1",
  "y1",
  "x2",
  "y2",
  "cx",
  "cy",
  "r",
  "rx",
  "ry",
  "dx",
  "dy",
  "points",
  "transform",
  "fill",
  "stroke",
  "opacity",
  "orient",
  "offset",
  "width",
  "height",
  "href",
  "xlink:href",
]);

function renderSafeSvgNode(
  node: ChildNode,
  key: string
): React.ReactNode {
  if (node.nodeType === Node.TEXT_NODE) {
    return node.textContent;
  }
  if (node.nodeType !== Node.ELEMENT_NODE) {
    return null;
  }

  const el = node as Element;
  const tagLower = el.tagName.toLowerCase();
  if (!ALLOWED_TAGS.has(tagLower)) {
    return null;
  }

  const props: Record<string, unknown> = { key };

  for (const attr of Array.from(el.attributes)) {
    const rawName = attr.name.toLowerCase();
    if (rawName.startsWith("on")) continue;

    const val = attr.value.trim();
    if (
      val.toLowerCase().includes("javascript:") ||
      val.toLowerCase().includes("data:text/html")
    ) {
      continue;
    }

    if (rawName === "href" || rawName === "xlink:href") {
      if (!val.startsWith("#")) continue;
      props.href = val;
      continue;
    }

    if (ATTR_MAP[rawName]) {
      props[ATTR_MAP[rawName]] = val;
    } else if (ALLOWED_PLAIN_ATTRS.has(rawName)) {
      props[rawName] = val;
    }
  }

  if (tagLower === "svg") {
    props.className = "w-full h-auto max-h-[280px] block mx-auto";
    if (!props.viewBox) {
      const w = Number(props.width) || 560;
      const h = Number(props.height) || 280;
      props.viewBox = `0 0 ${w} ${h}`;
    }
    delete props.width;
    delete props.height;
  }

  const children = Array.from(el.childNodes).map((child, idx) =>
    renderSafeSvgNode(child, `${key}_${idx}`)
  );

  const reactTag =
    tagLower === "lineargradient"
      ? "linearGradient"
      : tagLower === "radialgradient"
        ? "radialGradient"
        : tagLower === "clippath"
          ? "clipPath"
          : tagLower;

  return React.createElement(reactTag, props, ...children);
}

export const DiagramFigure: React.FC<DiagramFigureProps> = ({
  svg,
  caption,
}) => {
  const parsedSvg = useMemo(() => {
    const trimmed = (svg || "").trim();
    if (!trimmed || !trimmed.toLowerCase().includes("<svg")) return null;
    try {
      const parser = new DOMParser();
      const doc = parser.parseFromString(trimmed, "image/svg+xml");
      if (doc.querySelector("parsererror")) return null;
      const root = doc.documentElement;
      if (!root || root.tagName.toLowerCase() !== "svg") return null;
      return renderSafeSvgNode(root, "svg_root");
    } catch {
      return null;
    }
  }, [svg]);

  if (!parsedSvg) return null;

  return (
    <figure className="my-3.5 pl-6 print:pl-4">
      <div className="rounded-lg border border-slate-200 bg-white p-3.5 max-w-[540px]">
        {parsedSvg}
      </div>
      {caption && (
        <figcaption className="mt-1.5 text-xs font-medium text-slate-600 max-w-[540px]">
          {caption}
        </figcaption>
      )}
    </figure>
  );
};
