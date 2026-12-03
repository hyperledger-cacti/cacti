#!/usr/bin/env bash
# Build the Cacti whitepaper PDF (docs/docs/whitepaper/cacti-whitepaper-2026.pdf)
# from docs/docs/whitepaper/whitepaper.md using pandoc + XeLaTeX.
#
# Web-only markup with no PDF equivalent is stripped during preprocessing:
#   - the dark-mode-only logo <figure> block (remote SVG, only meaningful on the site),
#   - the [TOC] marker and its heading (pandoc generates its own table of contents),
#   - the in-body title and author lines (the LaTeX title block carries them).
#
# Requirements: pandoc, XeLaTeX (TeX Live), both on PATH.
# Usage: yarn whitepaper:pdf   (or bash docs/build-whitepaper-pdf.sh)
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
WHITEPAPER_DIR="${SCRIPT_DIR}/docs/whitepaper"
LOGO="${SCRIPT_DIR}/docs/images/HL_Cacti_Logo_Color.png"
OUTPUT="${WHITEPAPER_DIR}/cacti-whitepaper-2026.pdf"
TMP="$(mktemp -d)"
trap 'rm -rf "${TMP}"' EXIT

# Version and date live in the whitepaper.md frontmatter (single source of
# truth); fetch them and fail hard when absent.
frontmatter_value() {
  sed -n "/^$1:/s/^$1: *//p" "${WHITEPAPER_DIR}/whitepaper.md" \
    | sed -E "s/^['\"]?([^'\"]*)['\"]?[[:space:]]*\$/\1/" \
    | head -n 1
}
VERSION="$(frontmatter_value version)"
DATE="$(frontmatter_value date)"
: "${VERSION:?version: not set in docs/docs/whitepaper/whitepaper.md frontmatter}"
: "${DATE:?date: not set in docs/docs/whitepaper/whitepaper.md frontmatter}"

# Title/description/version/date stay in the whitepaper.md frontmatter.
# The date metadata renders on the title page as two stacked lines (version
# above the date); the preprocessing below rewrites the frontmatter date to
# the composed value — the two trailing spaces before the \n are the pandoc
# hard-line-break marker.
EDITION_DATE="date: \"Version ${VERSION}  \\\\n${DATE}\""

cat > "${TMP}/meta.yaml" <<'EOF'
author:
  - Rafael Belchior
  - Venkatraman Ramakrishna
  - Sandeep Nishad
EOF

# Cap images that carry no explicit size at the text width.
cat > "${TMP}/fit-images.lua" <<'EOF'
function Image (img)
  if img.attr.attributes.width == nil and img.attr.attributes.height == nil then
    img.attr.attributes.width = "100%"
  end
  return img
end
EOF

# Keep code listings inside the page width and map the arrow character,
# which Latin Modern lacks in text mode.
cat > "${TMP}/header.tex" <<'EOF'
\usepackage{fvextra}
\DefineVerbatimEnvironment{Highlighting}{Verbatim}{breaklines,breakanywhere,commandchars=\\\{\}}
\usepackage{newunicodechar}
\newunicodechar{→}{\ensuremath{\rightarrow}}
EOF

cat > "${TMP}/before-body.tex" <<EOF
\begin{center}
  \includegraphics[width=0.42\textwidth]{${LOGO}}
\end{center}
\begin{center}
  {\itshape\small with contributions from the Hyperledger Cacti community.}
\end{center}
EOF

# Preprocess: drop web-only markup, strip the listing filename attributes
# (pandoc rejects quoted attributes in fence info strings and drops the whole
# code block), and promote the abstract to an unnumbered section.
sed \
  -e '/^<figure markdown="span">$/,/^<\/figure>$/d' \
  -e '/^# Hyperledger Cacti: An Open Platform for Cross-Chain Applications$/d' \
  -e '/^Authors: /d' \
  -e '/^With the help of the Cacti community *$/d' \
  -e '/^\*with contributions from the Hyperledger Cacti community\.\*$/d' \
  -e '/^# Table of Contents$/d' \
  -e '/^\[TOC\]$/d' \
  -e 's/^\(```[a-zA-Z0-9_-]*\) title="[^"]*"/\1/' \
  -e "s|^date: .*|${EDITION_DATE}|" \
  -e 's/^## Abstract$/# Abstract {-}/' \
  "${WHITEPAPER_DIR}/whitepaper.md" > "${TMP}/whitepaper-pdf.md"

cd "${WHITEPAPER_DIR}"
pandoc "${TMP}/whitepaper-pdf.md" \
  --from=markdown \
  --to=latex \
  --pdf-engine=xelatex \
  --output="${OUTPUT}" \
  --metadata-file="${TMP}/meta.yaml" \
  --lua-filter="${TMP}/fit-images.lua" \
  --include-in-header="${TMP}/header.tex" \
  --include-before-body="${TMP}/before-body.tex" \
  --number-sections \
  --toc \
  --toc-depth=2 \
  --resource-path=.:.. \
  -V colorlinks=true \
  -V linkcolor=blue \
  -V urlcolor=blue \
  -V toccolor=black \
  -V geometry:margin=1in \
  -V fontsize=11pt \
  -V papersize=a4

echo "Built ${OUTPUT}"
