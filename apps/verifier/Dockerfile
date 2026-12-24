# One image for two kinds of containers: one installs packages, the other runs the code.
FROM node:26-slim

# The options that block Git and URL packages need npm 11.15 or newer.
RUN npm install --global npm@11.20.0

# /work gets the packages. /app/code gets the file with the code. Node.js looks for packages next
# to the code and then in the folders above it, so this link leads it to /work.
RUN mkdir -p /work /app/code \
  && chown node:node /work \
  && ln -s /work/node_modules /app/node_modules

USER node
WORKDIR /work
