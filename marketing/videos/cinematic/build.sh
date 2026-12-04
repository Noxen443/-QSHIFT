#!/bin/sh
# Bundles scene.js (Three.js) into scene.bundle.js, which 09-cinematic.html loads.
# Needs three@0.170.0 and esbuild somewhere on disk, e.g.:
#   mkdir -p /tmp/qbuild && cd /tmp/qbuild && npm i three@0.170.0 esbuild
#   NODE_PATH=/tmp/qbuild/node_modules sh cinematic/build.sh
set -e
cd "$(dirname "$0")"
ESBUILD="${ESBUILD:-$NODE_PATH/.bin/esbuild}"
"$ESBUILD" scene.js --bundle --format=iife --minify --loader:.png=dataurl --outfile=scene.bundle.js
