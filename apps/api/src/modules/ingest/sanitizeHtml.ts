import sanitizeHtml from "sanitize-html";

const emailTags = [
  "a",
  "abbr",
  "b",
  "blockquote",
  "br",
  "caption",
  "center",
  "code",
  "del",
  "div",
  "em",
  "font",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "hr",
  "i",
  "img",
  "ins",
  "li",
  "ol",
  "p",
  "pre",
  "small",
  "span",
  "strike",
  "strong",
  "sub",
  "sup",
  "table",
  "tbody",
  "td",
  "tfoot",
  "th",
  "thead",
  "tr",
  "u",
  "ul",
];

const safeLength = /^-?\d+(?:\.\d+)?(?:px|pt|em|rem|%)$/i;
const safeBoxLength = /^(?:auto|-?\d+(?:\.\d+)?(?:px|pt|em|rem|%)?)(?:\s+(?:auto|-?\d+(?:\.\d+)?(?:px|pt|em|rem|%)?)){0,3}$/i;
const safeColor = /^(?:#[\da-f]{3,8}|rgba?\([\d.,%\s]+\)|[a-z]+)$/i;

export function sanitizeEmailHtml(html: string): string {
  return sanitizeHtml(html, {
    allowedTags: emailTags,
    allowedAttributes: {
      a: ["href", "name", "target", "rel", "title"],
      img: ["alt", "title", "width", "height", "data-remote-src"],
      table: ["width", "border", "cellpadding", "cellspacing", "role"],
      td: ["width", "height", "colspan", "rowspan", "align", "valign", "bgcolor"],
      th: ["width", "height", "colspan", "rowspan", "align", "valign", "bgcolor"],
      tr: ["align", "valign", "bgcolor"],
      "*": ["style"],
    },
    allowedStyles: {
      "*": {
        color: [safeColor],
        "background-color": [safeColor],
        "font-size": [safeLength],
        "font-family": [/^[\w\s,"'-]+$/],
        "font-weight": [/^(?:normal|bold|[1-9]00)$/i],
        "font-style": [/^(?:normal|italic|oblique)$/i],
        "text-align": [/^(?:left|right|center|justify)$/i],
        "text-decoration": [/^(?:none|underline|line-through)$/i],
        "vertical-align": [/^(?:top|middle|bottom|baseline)$/i],
        "line-height": [/^(?:normal|\d+(?:\.\d+)?(?:px|pt|em|rem|%)?)$/i],
        width: [safeLength],
        height: [safeLength],
        "max-width": [safeLength],
        "min-width": [safeLength],
        padding: [safeBoxLength],
        "padding-left": [safeLength],
        "padding-right": [safeLength],
        "padding-top": [safeLength],
        "padding-bottom": [safeLength],
        margin: [safeBoxLength],
        "margin-left": [safeBoxLength],
        "margin-right": [safeBoxLength],
        "margin-top": [safeBoxLength],
        "margin-bottom": [safeBoxLength],
        border: [/^[\w\s#(),.%/-]+$/],
        "border-radius": [safeLength],
        display: [/^(?:inline|inline-block|block|table|table-cell|none)$/i],
      },
    },
    allowedSchemes: ["http", "https", "mailto", "tel"],
    allowedSchemesByTag: { img: ["http", "https"] },
    transformTags: {
      a: sanitizeHtml.simpleTransform("a", { target: "_blank", rel: "noopener noreferrer" }, true),
      img: (_tagName, attributes) => {
        const source = attributes.src ?? "";
        let safeSource: string | null = null;
        try {
          const url = new URL(source);
          if (
            (url.protocol === "http:" || url.protocol === "https:") &&
            !url.username &&
            !url.password
          ) {
            safeSource = url.toString();
          }
        } catch {
          // Relative, data, CID and malformed image sources stay blocked.
        }

        return {
          tagName: "img",
          attribs: {
            ...(attributes.alt ? { alt: attributes.alt } : {}),
            ...(attributes.title ? { title: attributes.title } : {}),
            ...(attributes.width ? { width: attributes.width } : {}),
            ...(attributes.height ? { height: attributes.height } : {}),
            ...(safeSource ? { "data-remote-src": safeSource } : {}),
          },
        };
      },
    },
  });
}
