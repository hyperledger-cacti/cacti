window.BENCHMARK_DATA = {
  "lastUpdate": 1798705125992,
  "repoUrl": "https://github.com/hyperledger-cacti/cacti",
  "entries": {
    "Benchmark": [
      {
        "commit": {
          "author": {
            "name": "Rafael Belchior",
            "username": "RafaelAPB",
            "email": "rafael.belchior@tecnico.ulisboa.pt"
          },
          "committer": {
            "name": "Rafael Belchior",
            "username": "RafaelAPB",
            "email": "RafaelAPB@users.noreply.github.com"
          },
          "id": "e9affbc8f2ac9d8f11e07263c3bad9fd09e355fc",
          "message": "docs: repair strict mkdocs build and cite whitepaper v2\n\nThe Deploy Docs (Github Pages) pipeline has failed on every main push\nsince 2026-09-14: `mkdocs build --strict` aborts with 12 warnings, and\nrun 46066094576 additionally hit a separate exit-5 failure in the SATP\nHermes docs step. The docs site (and with it the whitepaper v2 page)\nhas not published since. This change makes the strict gate pass and\nadds a citation for whitepaper v2.\n\ndocs/docs: fix the 12 strict-mode warnings.\n- cactus/contributing.md and\n  cactus/regulatory-and-industry-initiatives-reading-list.md: repoint\n  the prev/next footers to the surviving nav chain after the v1\n  whitepaper page was removed.\n- concepts/asset-exchange.md, asset-transfer.md, data-sharing.md,\n  relay.md: correct weaver relative paths (user stories and\n  images-weaver-docs are one level up).\n- index.md, use-cases.md, references/specs.md: repoint whitepaper\n  links to the v2 page in the docs tree.\n\ndocs/docs/images: restore the assets that referenced the removed\nimages symlink (theme logo and favicon, index.md logos, architecture\nand vision diagrams) as tracked files alongside the whitepaper/ dir.\n\nBUILD.md, packages/cacti-plugin-ledger-connector-canton/README.md:\nuse absolute GitHub URLs for links that resolve on GitHub but not from\nthe mkdocs pages that snippet-include these files (cactus/build.md,\ncactus/packages/cacti-plugin-ledger-connector-canton.md).\n\nREADME-cactus.md: point the whitepaper entry at v2.\n\nREADME.md, CITATION.cff: add a Citation section with the\ncacti-whitepaper-2026 @techreport entry (authors: Rafael Belchior,\nVentrakaman Ramakrishna, Sandeep Nishad, Hyperledger Cacti\nContributors; Hyperledger Foundation, 2026) and machine-readable\nCITATION.cff metadata rendering the same report via preferred-citation.\n\n.github/workflows/docs-build-check.yml: build with --strict, the same\ngate deploy_docs.yml applies before publishing, so a warning that\nfails the deploy fails on the PR first; run the check when the files\nthe docs pages snippet-include change (root, package and extension\nmarkdown), not only under docs/.\n\nVerified: mkdocs build --strict exits clean (previously 12 warnings),\nthe whitepaper config builds, and all 208 local asset references in\nthe rendered pages resolve.\n\nAddresses #4596\n\nAssisted-by: zai:glm-5.4\nSigned-off-by: Rafael Belchior <rafael.belchior@tecnico.ulisboa.pt>",
          "timestamp": "2026-11-27T21:33:28Z",
          "url": "https://github.com/hyperledger-cacti/cacti/commit/e9affbc8f2ac9d8f11e07263c3bad9fd09e355fc"
        },
        "date": 1796285651619,
        "tool": "benchmarkjs",
        "benches": [
          {
            "name": "cmd-api-server_HTTP_GET_getOpenApiSpecV1",
            "value": 754,
            "range": "±4.04%",
            "unit": "ops/sec",
            "extra": "174 samples"
          },
          {
            "name": "cmd-api-server_gRPC_GetOpenApiSpecV1",
            "value": 893,
            "range": "±2.18%",
            "unit": "ops/sec",
            "extra": "182 samples"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "name": "Rafael Belchior",
            "username": "RafaelAPB",
            "email": "rafael.belchior@tecnico.ulisboa.pt"
          },
          "committer": {
            "name": "Rafael Belchior",
            "username": "RafaelAPB",
            "email": "RafaelAPB@users.noreply.github.com"
          },
          "id": "e9affbc8f2ac9d8f11e07263c3bad9fd09e355fc",
          "message": "docs: repair strict mkdocs build and cite whitepaper v2\n\nThe Deploy Docs (Github Pages) pipeline has failed on every main push\nsince 2026-09-14: `mkdocs build --strict` aborts with 12 warnings, and\nrun 46066094576 additionally hit a separate exit-5 failure in the SATP\nHermes docs step. The docs site (and with it the whitepaper v2 page)\nhas not published since. This change makes the strict gate pass and\nadds a citation for whitepaper v2.\n\ndocs/docs: fix the 12 strict-mode warnings.\n- cactus/contributing.md and\n  cactus/regulatory-and-industry-initiatives-reading-list.md: repoint\n  the prev/next footers to the surviving nav chain after the v1\n  whitepaper page was removed.\n- concepts/asset-exchange.md, asset-transfer.md, data-sharing.md,\n  relay.md: correct weaver relative paths (user stories and\n  images-weaver-docs are one level up).\n- index.md, use-cases.md, references/specs.md: repoint whitepaper\n  links to the v2 page in the docs tree.\n\ndocs/docs/images: restore the assets that referenced the removed\nimages symlink (theme logo and favicon, index.md logos, architecture\nand vision diagrams) as tracked files alongside the whitepaper/ dir.\n\nBUILD.md, packages/cacti-plugin-ledger-connector-canton/README.md:\nuse absolute GitHub URLs for links that resolve on GitHub but not from\nthe mkdocs pages that snippet-include these files (cactus/build.md,\ncactus/packages/cacti-plugin-ledger-connector-canton.md).\n\nREADME-cactus.md: point the whitepaper entry at v2.\n\nREADME.md, CITATION.cff: add a Citation section with the\ncacti-whitepaper-2026 @techreport entry (authors: Rafael Belchior,\nVentrakaman Ramakrishna, Sandeep Nishad, Hyperledger Cacti\nContributors; Hyperledger Foundation, 2026) and machine-readable\nCITATION.cff metadata rendering the same report via preferred-citation.\n\n.github/workflows/docs-build-check.yml: build with --strict, the same\ngate deploy_docs.yml applies before publishing, so a warning that\nfails the deploy fails on the PR first; run the check when the files\nthe docs pages snippet-include change (root, package and extension\nmarkdown), not only under docs/.\n\nVerified: mkdocs build --strict exits clean (previously 12 warnings),\nthe whitepaper config builds, and all 208 local asset references in\nthe rendered pages resolve.\n\nAddresses #4596\n\nAssisted-by: zai:glm-5.4\nSigned-off-by: Rafael Belchior <rafael.belchior@tecnico.ulisboa.pt>",
          "timestamp": "2026-11-27T21:33:28Z",
          "url": "https://github.com/hyperledger-cacti/cacti/commit/e9affbc8f2ac9d8f11e07263c3bad9fd09e355fc"
        },
        "date": 1796285998805,
        "tool": "benchmarkjs",
        "benches": [
          {
            "name": "plugin-ledger-connector-besu_HTTP_GET_getOpenApiSpecV1",
            "value": 914,
            "range": "±3.25%",
            "unit": "ops/sec",
            "extra": "183 samples"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "name": "Rafael Belchior",
            "username": "RafaelAPB",
            "email": "rafael.belchior@tecnico.ulisboa.pt"
          },
          "committer": {
            "name": "Rafael Belchior",
            "username": "RafaelAPB",
            "email": "RafaelAPB@users.noreply.github.com"
          },
          "id": "e9affbc8f2ac9d8f11e07263c3bad9fd09e355fc",
          "message": "docs: repair strict mkdocs build and cite whitepaper v2\n\nThe Deploy Docs (Github Pages) pipeline has failed on every main push\nsince 2026-09-14: `mkdocs build --strict` aborts with 12 warnings, and\nrun 46066094576 additionally hit a separate exit-5 failure in the SATP\nHermes docs step. The docs site (and with it the whitepaper v2 page)\nhas not published since. This change makes the strict gate pass and\nadds a citation for whitepaper v2.\n\ndocs/docs: fix the 12 strict-mode warnings.\n- cactus/contributing.md and\n  cactus/regulatory-and-industry-initiatives-reading-list.md: repoint\n  the prev/next footers to the surviving nav chain after the v1\n  whitepaper page was removed.\n- concepts/asset-exchange.md, asset-transfer.md, data-sharing.md,\n  relay.md: correct weaver relative paths (user stories and\n  images-weaver-docs are one level up).\n- index.md, use-cases.md, references/specs.md: repoint whitepaper\n  links to the v2 page in the docs tree.\n\ndocs/docs/images: restore the assets that referenced the removed\nimages symlink (theme logo and favicon, index.md logos, architecture\nand vision diagrams) as tracked files alongside the whitepaper/ dir.\n\nBUILD.md, packages/cacti-plugin-ledger-connector-canton/README.md:\nuse absolute GitHub URLs for links that resolve on GitHub but not from\nthe mkdocs pages that snippet-include these files (cactus/build.md,\ncactus/packages/cacti-plugin-ledger-connector-canton.md).\n\nREADME-cactus.md: point the whitepaper entry at v2.\n\nREADME.md, CITATION.cff: add a Citation section with the\ncacti-whitepaper-2026 @techreport entry (authors: Rafael Belchior,\nVentrakaman Ramakrishna, Sandeep Nishad, Hyperledger Cacti\nContributors; Hyperledger Foundation, 2026) and machine-readable\nCITATION.cff metadata rendering the same report via preferred-citation.\n\n.github/workflows/docs-build-check.yml: build with --strict, the same\ngate deploy_docs.yml applies before publishing, so a warning that\nfails the deploy fails on the PR first; run the check when the files\nthe docs pages snippet-include change (root, package and extension\nmarkdown), not only under docs/.\n\nVerified: mkdocs build --strict exits clean (previously 12 warnings),\nthe whitepaper config builds, and all 208 local asset references in\nthe rendered pages resolve.\n\nAddresses #4596\n\nAssisted-by: zai:glm-5.4\nSigned-off-by: Rafael Belchior <rafael.belchior@tecnico.ulisboa.pt>",
          "timestamp": "2026-11-27T21:33:28Z",
          "url": "https://github.com/hyperledger-cacti/cacti/commit/e9affbc8f2ac9d8f11e07263c3bad9fd09e355fc"
        },
        "date": 1796631165908,
        "tool": "benchmarkjs",
        "benches": [
          {
            "name": "cmd-api-server_HTTP_GET_getOpenApiSpecV1",
            "value": 983,
            "range": "±3.96%",
            "unit": "ops/sec",
            "extra": "174 samples"
          },
          {
            "name": "cmd-api-server_gRPC_GetOpenApiSpecV1",
            "value": 1273,
            "range": "±4.41%",
            "unit": "ops/sec",
            "extra": "176 samples"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "name": "Rafael Belchior",
            "username": "RafaelAPB",
            "email": "rafael.belchior@tecnico.ulisboa.pt"
          },
          "committer": {
            "name": "Rafael Belchior",
            "username": "RafaelAPB",
            "email": "RafaelAPB@users.noreply.github.com"
          },
          "id": "e9affbc8f2ac9d8f11e07263c3bad9fd09e355fc",
          "message": "docs: repair strict mkdocs build and cite whitepaper v2\n\nThe Deploy Docs (Github Pages) pipeline has failed on every main push\nsince 2026-09-14: `mkdocs build --strict` aborts with 12 warnings, and\nrun 46066094576 additionally hit a separate exit-5 failure in the SATP\nHermes docs step. The docs site (and with it the whitepaper v2 page)\nhas not published since. This change makes the strict gate pass and\nadds a citation for whitepaper v2.\n\ndocs/docs: fix the 12 strict-mode warnings.\n- cactus/contributing.md and\n  cactus/regulatory-and-industry-initiatives-reading-list.md: repoint\n  the prev/next footers to the surviving nav chain after the v1\n  whitepaper page was removed.\n- concepts/asset-exchange.md, asset-transfer.md, data-sharing.md,\n  relay.md: correct weaver relative paths (user stories and\n  images-weaver-docs are one level up).\n- index.md, use-cases.md, references/specs.md: repoint whitepaper\n  links to the v2 page in the docs tree.\n\ndocs/docs/images: restore the assets that referenced the removed\nimages symlink (theme logo and favicon, index.md logos, architecture\nand vision diagrams) as tracked files alongside the whitepaper/ dir.\n\nBUILD.md, packages/cacti-plugin-ledger-connector-canton/README.md:\nuse absolute GitHub URLs for links that resolve on GitHub but not from\nthe mkdocs pages that snippet-include these files (cactus/build.md,\ncactus/packages/cacti-plugin-ledger-connector-canton.md).\n\nREADME-cactus.md: point the whitepaper entry at v2.\n\nREADME.md, CITATION.cff: add a Citation section with the\ncacti-whitepaper-2026 @techreport entry (authors: Rafael Belchior,\nVentrakaman Ramakrishna, Sandeep Nishad, Hyperledger Cacti\nContributors; Hyperledger Foundation, 2026) and machine-readable\nCITATION.cff metadata rendering the same report via preferred-citation.\n\n.github/workflows/docs-build-check.yml: build with --strict, the same\ngate deploy_docs.yml applies before publishing, so a warning that\nfails the deploy fails on the PR first; run the check when the files\nthe docs pages snippet-include change (root, package and extension\nmarkdown), not only under docs/.\n\nVerified: mkdocs build --strict exits clean (previously 12 warnings),\nthe whitepaper config builds, and all 208 local asset references in\nthe rendered pages resolve.\n\nAddresses #4596\n\nAssisted-by: zai:glm-5.4\nSigned-off-by: Rafael Belchior <rafael.belchior@tecnico.ulisboa.pt>",
          "timestamp": "2026-11-27T21:33:28Z",
          "url": "https://github.com/hyperledger-cacti/cacti/commit/e9affbc8f2ac9d8f11e07263c3bad9fd09e355fc"
        },
        "date": 1796631556440,
        "tool": "benchmarkjs",
        "benches": [
          {
            "name": "plugin-ledger-connector-besu_HTTP_GET_getOpenApiSpecV1",
            "value": 1163,
            "range": "±2.98%",
            "unit": "ops/sec",
            "extra": "180 samples"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "name": "Rafael Belchior",
            "username": "RafaelAPB",
            "email": "rafael.belchior@tecnico.ulisboa.pt"
          },
          "committer": {
            "name": "Rafael Belchior",
            "username": "RafaelAPB",
            "email": "RafaelAPB@users.noreply.github.com"
          },
          "id": "e9affbc8f2ac9d8f11e07263c3bad9fd09e355fc",
          "message": "docs: repair strict mkdocs build and cite whitepaper v2\n\nThe Deploy Docs (Github Pages) pipeline has failed on every main push\nsince 2026-09-14: `mkdocs build --strict` aborts with 12 warnings, and\nrun 46066094576 additionally hit a separate exit-5 failure in the SATP\nHermes docs step. The docs site (and with it the whitepaper v2 page)\nhas not published since. This change makes the strict gate pass and\nadds a citation for whitepaper v2.\n\ndocs/docs: fix the 12 strict-mode warnings.\n- cactus/contributing.md and\n  cactus/regulatory-and-industry-initiatives-reading-list.md: repoint\n  the prev/next footers to the surviving nav chain after the v1\n  whitepaper page was removed.\n- concepts/asset-exchange.md, asset-transfer.md, data-sharing.md,\n  relay.md: correct weaver relative paths (user stories and\n  images-weaver-docs are one level up).\n- index.md, use-cases.md, references/specs.md: repoint whitepaper\n  links to the v2 page in the docs tree.\n\ndocs/docs/images: restore the assets that referenced the removed\nimages symlink (theme logo and favicon, index.md logos, architecture\nand vision diagrams) as tracked files alongside the whitepaper/ dir.\n\nBUILD.md, packages/cacti-plugin-ledger-connector-canton/README.md:\nuse absolute GitHub URLs for links that resolve on GitHub but not from\nthe mkdocs pages that snippet-include these files (cactus/build.md,\ncactus/packages/cacti-plugin-ledger-connector-canton.md).\n\nREADME-cactus.md: point the whitepaper entry at v2.\n\nREADME.md, CITATION.cff: add a Citation section with the\ncacti-whitepaper-2026 @techreport entry (authors: Rafael Belchior,\nVentrakaman Ramakrishna, Sandeep Nishad, Hyperledger Cacti\nContributors; Hyperledger Foundation, 2026) and machine-readable\nCITATION.cff metadata rendering the same report via preferred-citation.\n\n.github/workflows/docs-build-check.yml: build with --strict, the same\ngate deploy_docs.yml applies before publishing, so a warning that\nfails the deploy fails on the PR first; run the check when the files\nthe docs pages snippet-include change (root, package and extension\nmarkdown), not only under docs/.\n\nVerified: mkdocs build --strict exits clean (previously 12 warnings),\nthe whitepaper config builds, and all 208 local asset references in\nthe rendered pages resolve.\n\nAddresses #4596\n\nAssisted-by: zai:glm-5.4\nSigned-off-by: Rafael Belchior <rafael.belchior@tecnico.ulisboa.pt>",
          "timestamp": "2026-11-27T21:33:28Z",
          "url": "https://github.com/hyperledger-cacti/cacti/commit/e9affbc8f2ac9d8f11e07263c3bad9fd09e355fc"
        },
        "date": 1796890406278,
        "tool": "benchmarkjs",
        "benches": [
          {
            "name": "cmd-api-server_HTTP_GET_getOpenApiSpecV1",
            "value": 754,
            "range": "±3.97%",
            "unit": "ops/sec",
            "extra": "175 samples"
          },
          {
            "name": "cmd-api-server_gRPC_GetOpenApiSpecV1",
            "value": 838,
            "range": "±2.24%",
            "unit": "ops/sec",
            "extra": "179 samples"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "name": "Rafael Belchior",
            "username": "RafaelAPB",
            "email": "rafael.belchior@tecnico.ulisboa.pt"
          },
          "committer": {
            "name": "Rafael Belchior",
            "username": "RafaelAPB",
            "email": "RafaelAPB@users.noreply.github.com"
          },
          "id": "e9affbc8f2ac9d8f11e07263c3bad9fd09e355fc",
          "message": "docs: repair strict mkdocs build and cite whitepaper v2\n\nThe Deploy Docs (Github Pages) pipeline has failed on every main push\nsince 2026-09-14: `mkdocs build --strict` aborts with 12 warnings, and\nrun 46066094576 additionally hit a separate exit-5 failure in the SATP\nHermes docs step. The docs site (and with it the whitepaper v2 page)\nhas not published since. This change makes the strict gate pass and\nadds a citation for whitepaper v2.\n\ndocs/docs: fix the 12 strict-mode warnings.\n- cactus/contributing.md and\n  cactus/regulatory-and-industry-initiatives-reading-list.md: repoint\n  the prev/next footers to the surviving nav chain after the v1\n  whitepaper page was removed.\n- concepts/asset-exchange.md, asset-transfer.md, data-sharing.md,\n  relay.md: correct weaver relative paths (user stories and\n  images-weaver-docs are one level up).\n- index.md, use-cases.md, references/specs.md: repoint whitepaper\n  links to the v2 page in the docs tree.\n\ndocs/docs/images: restore the assets that referenced the removed\nimages symlink (theme logo and favicon, index.md logos, architecture\nand vision diagrams) as tracked files alongside the whitepaper/ dir.\n\nBUILD.md, packages/cacti-plugin-ledger-connector-canton/README.md:\nuse absolute GitHub URLs for links that resolve on GitHub but not from\nthe mkdocs pages that snippet-include these files (cactus/build.md,\ncactus/packages/cacti-plugin-ledger-connector-canton.md).\n\nREADME-cactus.md: point the whitepaper entry at v2.\n\nREADME.md, CITATION.cff: add a Citation section with the\ncacti-whitepaper-2026 @techreport entry (authors: Rafael Belchior,\nVentrakaman Ramakrishna, Sandeep Nishad, Hyperledger Cacti\nContributors; Hyperledger Foundation, 2026) and machine-readable\nCITATION.cff metadata rendering the same report via preferred-citation.\n\n.github/workflows/docs-build-check.yml: build with --strict, the same\ngate deploy_docs.yml applies before publishing, so a warning that\nfails the deploy fails on the PR first; run the check when the files\nthe docs pages snippet-include change (root, package and extension\nmarkdown), not only under docs/.\n\nVerified: mkdocs build --strict exits clean (previously 12 warnings),\nthe whitepaper config builds, and all 208 local asset references in\nthe rendered pages resolve.\n\nAddresses #4596\n\nAssisted-by: zai:glm-5.4\nSigned-off-by: Rafael Belchior <rafael.belchior@tecnico.ulisboa.pt>",
          "timestamp": "2026-11-27T21:33:28Z",
          "url": "https://github.com/hyperledger-cacti/cacti/commit/e9affbc8f2ac9d8f11e07263c3bad9fd09e355fc"
        },
        "date": 1796890651179,
        "tool": "benchmarkjs",
        "benches": [
          {
            "name": "plugin-ledger-connector-besu_HTTP_GET_getOpenApiSpecV1",
            "value": 958,
            "range": "±3.43%",
            "unit": "ops/sec",
            "extra": "181 samples"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "name": "Rafael Belchior",
            "username": "RafaelAPB",
            "email": "rafael.belchior@tecnico.ulisboa.pt"
          },
          "committer": {
            "name": "Rafael Belchior",
            "username": "RafaelAPB",
            "email": "RafaelAPB@users.noreply.github.com"
          },
          "id": "e9affbc8f2ac9d8f11e07263c3bad9fd09e355fc",
          "message": "docs: repair strict mkdocs build and cite whitepaper v2\n\nThe Deploy Docs (Github Pages) pipeline has failed on every main push\nsince 2026-09-14: `mkdocs build --strict` aborts with 12 warnings, and\nrun 46066094576 additionally hit a separate exit-5 failure in the SATP\nHermes docs step. The docs site (and with it the whitepaper v2 page)\nhas not published since. This change makes the strict gate pass and\nadds a citation for whitepaper v2.\n\ndocs/docs: fix the 12 strict-mode warnings.\n- cactus/contributing.md and\n  cactus/regulatory-and-industry-initiatives-reading-list.md: repoint\n  the prev/next footers to the surviving nav chain after the v1\n  whitepaper page was removed.\n- concepts/asset-exchange.md, asset-transfer.md, data-sharing.md,\n  relay.md: correct weaver relative paths (user stories and\n  images-weaver-docs are one level up).\n- index.md, use-cases.md, references/specs.md: repoint whitepaper\n  links to the v2 page in the docs tree.\n\ndocs/docs/images: restore the assets that referenced the removed\nimages symlink (theme logo and favicon, index.md logos, architecture\nand vision diagrams) as tracked files alongside the whitepaper/ dir.\n\nBUILD.md, packages/cacti-plugin-ledger-connector-canton/README.md:\nuse absolute GitHub URLs for links that resolve on GitHub but not from\nthe mkdocs pages that snippet-include these files (cactus/build.md,\ncactus/packages/cacti-plugin-ledger-connector-canton.md).\n\nREADME-cactus.md: point the whitepaper entry at v2.\n\nREADME.md, CITATION.cff: add a Citation section with the\ncacti-whitepaper-2026 @techreport entry (authors: Rafael Belchior,\nVentrakaman Ramakrishna, Sandeep Nishad, Hyperledger Cacti\nContributors; Hyperledger Foundation, 2026) and machine-readable\nCITATION.cff metadata rendering the same report via preferred-citation.\n\n.github/workflows/docs-build-check.yml: build with --strict, the same\ngate deploy_docs.yml applies before publishing, so a warning that\nfails the deploy fails on the PR first; run the check when the files\nthe docs pages snippet-include change (root, package and extension\nmarkdown), not only under docs/.\n\nVerified: mkdocs build --strict exits clean (previously 12 warnings),\nthe whitepaper config builds, and all 208 local asset references in\nthe rendered pages resolve.\n\nAddresses #4596\n\nAssisted-by: zai:glm-5.4\nSigned-off-by: Rafael Belchior <rafael.belchior@tecnico.ulisboa.pt>",
          "timestamp": "2026-11-27T21:33:28Z",
          "url": "https://github.com/hyperledger-cacti/cacti/commit/e9affbc8f2ac9d8f11e07263c3bad9fd09e355fc"
        },
        "date": 1797235985634,
        "tool": "benchmarkjs",
        "benches": [
          {
            "name": "cmd-api-server_HTTP_GET_getOpenApiSpecV1",
            "value": 639,
            "range": "±3.40%",
            "unit": "ops/sec",
            "extra": "177 samples"
          },
          {
            "name": "cmd-api-server_gRPC_GetOpenApiSpecV1",
            "value": 726,
            "range": "±2.13%",
            "unit": "ops/sec",
            "extra": "183 samples"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "name": "Rafael Belchior",
            "username": "RafaelAPB",
            "email": "rafael.belchior@tecnico.ulisboa.pt"
          },
          "committer": {
            "name": "Rafael Belchior",
            "username": "RafaelAPB",
            "email": "RafaelAPB@users.noreply.github.com"
          },
          "id": "e9affbc8f2ac9d8f11e07263c3bad9fd09e355fc",
          "message": "docs: repair strict mkdocs build and cite whitepaper v2\n\nThe Deploy Docs (Github Pages) pipeline has failed on every main push\nsince 2026-09-14: `mkdocs build --strict` aborts with 12 warnings, and\nrun 46066094576 additionally hit a separate exit-5 failure in the SATP\nHermes docs step. The docs site (and with it the whitepaper v2 page)\nhas not published since. This change makes the strict gate pass and\nadds a citation for whitepaper v2.\n\ndocs/docs: fix the 12 strict-mode warnings.\n- cactus/contributing.md and\n  cactus/regulatory-and-industry-initiatives-reading-list.md: repoint\n  the prev/next footers to the surviving nav chain after the v1\n  whitepaper page was removed.\n- concepts/asset-exchange.md, asset-transfer.md, data-sharing.md,\n  relay.md: correct weaver relative paths (user stories and\n  images-weaver-docs are one level up).\n- index.md, use-cases.md, references/specs.md: repoint whitepaper\n  links to the v2 page in the docs tree.\n\ndocs/docs/images: restore the assets that referenced the removed\nimages symlink (theme logo and favicon, index.md logos, architecture\nand vision diagrams) as tracked files alongside the whitepaper/ dir.\n\nBUILD.md, packages/cacti-plugin-ledger-connector-canton/README.md:\nuse absolute GitHub URLs for links that resolve on GitHub but not from\nthe mkdocs pages that snippet-include these files (cactus/build.md,\ncactus/packages/cacti-plugin-ledger-connector-canton.md).\n\nREADME-cactus.md: point the whitepaper entry at v2.\n\nREADME.md, CITATION.cff: add a Citation section with the\ncacti-whitepaper-2026 @techreport entry (authors: Rafael Belchior,\nVentrakaman Ramakrishna, Sandeep Nishad, Hyperledger Cacti\nContributors; Hyperledger Foundation, 2026) and machine-readable\nCITATION.cff metadata rendering the same report via preferred-citation.\n\n.github/workflows/docs-build-check.yml: build with --strict, the same\ngate deploy_docs.yml applies before publishing, so a warning that\nfails the deploy fails on the PR first; run the check when the files\nthe docs pages snippet-include change (root, package and extension\nmarkdown), not only under docs/.\n\nVerified: mkdocs build --strict exits clean (previously 12 warnings),\nthe whitepaper config builds, and all 208 local asset references in\nthe rendered pages resolve.\n\nAddresses #4596\n\nAssisted-by: zai:glm-5.4\nSigned-off-by: Rafael Belchior <rafael.belchior@tecnico.ulisboa.pt>",
          "timestamp": "2026-11-27T21:33:28Z",
          "url": "https://github.com/hyperledger-cacti/cacti/commit/e9affbc8f2ac9d8f11e07263c3bad9fd09e355fc"
        },
        "date": 1797236266709,
        "tool": "benchmarkjs",
        "benches": [
          {
            "name": "plugin-ledger-connector-besu_HTTP_GET_getOpenApiSpecV1",
            "value": 886,
            "range": "±3.23%",
            "unit": "ops/sec",
            "extra": "180 samples"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "name": "Rafael Belchior",
            "username": "RafaelAPB",
            "email": "rafael.belchior@tecnico.ulisboa.pt"
          },
          "committer": {
            "name": "Rafael Belchior",
            "username": "RafaelAPB",
            "email": "RafaelAPB@users.noreply.github.com"
          },
          "id": "e9affbc8f2ac9d8f11e07263c3bad9fd09e355fc",
          "message": "docs: repair strict mkdocs build and cite whitepaper v2\n\nThe Deploy Docs (Github Pages) pipeline has failed on every main push\nsince 2026-09-14: `mkdocs build --strict` aborts with 12 warnings, and\nrun 46066094576 additionally hit a separate exit-5 failure in the SATP\nHermes docs step. The docs site (and with it the whitepaper v2 page)\nhas not published since. This change makes the strict gate pass and\nadds a citation for whitepaper v2.\n\ndocs/docs: fix the 12 strict-mode warnings.\n- cactus/contributing.md and\n  cactus/regulatory-and-industry-initiatives-reading-list.md: repoint\n  the prev/next footers to the surviving nav chain after the v1\n  whitepaper page was removed.\n- concepts/asset-exchange.md, asset-transfer.md, data-sharing.md,\n  relay.md: correct weaver relative paths (user stories and\n  images-weaver-docs are one level up).\n- index.md, use-cases.md, references/specs.md: repoint whitepaper\n  links to the v2 page in the docs tree.\n\ndocs/docs/images: restore the assets that referenced the removed\nimages symlink (theme logo and favicon, index.md logos, architecture\nand vision diagrams) as tracked files alongside the whitepaper/ dir.\n\nBUILD.md, packages/cacti-plugin-ledger-connector-canton/README.md:\nuse absolute GitHub URLs for links that resolve on GitHub but not from\nthe mkdocs pages that snippet-include these files (cactus/build.md,\ncactus/packages/cacti-plugin-ledger-connector-canton.md).\n\nREADME-cactus.md: point the whitepaper entry at v2.\n\nREADME.md, CITATION.cff: add a Citation section with the\ncacti-whitepaper-2026 @techreport entry (authors: Rafael Belchior,\nVentrakaman Ramakrishna, Sandeep Nishad, Hyperledger Cacti\nContributors; Hyperledger Foundation, 2026) and machine-readable\nCITATION.cff metadata rendering the same report via preferred-citation.\n\n.github/workflows/docs-build-check.yml: build with --strict, the same\ngate deploy_docs.yml applies before publishing, so a warning that\nfails the deploy fails on the PR first; run the check when the files\nthe docs pages snippet-include change (root, package and extension\nmarkdown), not only under docs/.\n\nVerified: mkdocs build --strict exits clean (previously 12 warnings),\nthe whitepaper config builds, and all 208 local asset references in\nthe rendered pages resolve.\n\nAddresses #4596\n\nAssisted-by: zai:glm-5.4\nSigned-off-by: Rafael Belchior <rafael.belchior@tecnico.ulisboa.pt>",
          "timestamp": "2026-11-27T21:33:28Z",
          "url": "https://github.com/hyperledger-cacti/cacti/commit/e9affbc8f2ac9d8f11e07263c3bad9fd09e355fc"
        },
        "date": 1797495281401,
        "tool": "benchmarkjs",
        "benches": [
          {
            "name": "cmd-api-server_HTTP_GET_getOpenApiSpecV1",
            "value": 617,
            "range": "±3.08%",
            "unit": "ops/sec",
            "extra": "175 samples"
          },
          {
            "name": "cmd-api-server_gRPC_GetOpenApiSpecV1",
            "value": 694,
            "range": "±2.16%",
            "unit": "ops/sec",
            "extra": "183 samples"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "name": "Rafael Belchior",
            "username": "RafaelAPB",
            "email": "rafael.belchior@tecnico.ulisboa.pt"
          },
          "committer": {
            "name": "Rafael Belchior",
            "username": "RafaelAPB",
            "email": "RafaelAPB@users.noreply.github.com"
          },
          "id": "e9affbc8f2ac9d8f11e07263c3bad9fd09e355fc",
          "message": "docs: repair strict mkdocs build and cite whitepaper v2\n\nThe Deploy Docs (Github Pages) pipeline has failed on every main push\nsince 2026-09-14: `mkdocs build --strict` aborts with 12 warnings, and\nrun 46066094576 additionally hit a separate exit-5 failure in the SATP\nHermes docs step. The docs site (and with it the whitepaper v2 page)\nhas not published since. This change makes the strict gate pass and\nadds a citation for whitepaper v2.\n\ndocs/docs: fix the 12 strict-mode warnings.\n- cactus/contributing.md and\n  cactus/regulatory-and-industry-initiatives-reading-list.md: repoint\n  the prev/next footers to the surviving nav chain after the v1\n  whitepaper page was removed.\n- concepts/asset-exchange.md, asset-transfer.md, data-sharing.md,\n  relay.md: correct weaver relative paths (user stories and\n  images-weaver-docs are one level up).\n- index.md, use-cases.md, references/specs.md: repoint whitepaper\n  links to the v2 page in the docs tree.\n\ndocs/docs/images: restore the assets that referenced the removed\nimages symlink (theme logo and favicon, index.md logos, architecture\nand vision diagrams) as tracked files alongside the whitepaper/ dir.\n\nBUILD.md, packages/cacti-plugin-ledger-connector-canton/README.md:\nuse absolute GitHub URLs for links that resolve on GitHub but not from\nthe mkdocs pages that snippet-include these files (cactus/build.md,\ncactus/packages/cacti-plugin-ledger-connector-canton.md).\n\nREADME-cactus.md: point the whitepaper entry at v2.\n\nREADME.md, CITATION.cff: add a Citation section with the\ncacti-whitepaper-2026 @techreport entry (authors: Rafael Belchior,\nVentrakaman Ramakrishna, Sandeep Nishad, Hyperledger Cacti\nContributors; Hyperledger Foundation, 2026) and machine-readable\nCITATION.cff metadata rendering the same report via preferred-citation.\n\n.github/workflows/docs-build-check.yml: build with --strict, the same\ngate deploy_docs.yml applies before publishing, so a warning that\nfails the deploy fails on the PR first; run the check when the files\nthe docs pages snippet-include change (root, package and extension\nmarkdown), not only under docs/.\n\nVerified: mkdocs build --strict exits clean (previously 12 warnings),\nthe whitepaper config builds, and all 208 local asset references in\nthe rendered pages resolve.\n\nAddresses #4596\n\nAssisted-by: zai:glm-5.4\nSigned-off-by: Rafael Belchior <rafael.belchior@tecnico.ulisboa.pt>",
          "timestamp": "2026-11-27T21:33:28Z",
          "url": "https://github.com/hyperledger-cacti/cacti/commit/e9affbc8f2ac9d8f11e07263c3bad9fd09e355fc"
        },
        "date": 1797495551895,
        "tool": "benchmarkjs",
        "benches": [
          {
            "name": "plugin-ledger-connector-besu_HTTP_GET_getOpenApiSpecV1",
            "value": 694,
            "range": "±37.30%",
            "unit": "ops/sec",
            "extra": "184 samples"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "name": "Rafael Belchior",
            "username": "RafaelAPB",
            "email": "rafael.belchior@tecnico.ulisboa.pt"
          },
          "committer": {
            "name": "Rafael Belchior",
            "username": "RafaelAPB",
            "email": "RafaelAPB@users.noreply.github.com"
          },
          "id": "e9affbc8f2ac9d8f11e07263c3bad9fd09e355fc",
          "message": "docs: repair strict mkdocs build and cite whitepaper v2\n\nThe Deploy Docs (Github Pages) pipeline has failed on every main push\nsince 2026-09-14: `mkdocs build --strict` aborts with 12 warnings, and\nrun 46066094576 additionally hit a separate exit-5 failure in the SATP\nHermes docs step. The docs site (and with it the whitepaper v2 page)\nhas not published since. This change makes the strict gate pass and\nadds a citation for whitepaper v2.\n\ndocs/docs: fix the 12 strict-mode warnings.\n- cactus/contributing.md and\n  cactus/regulatory-and-industry-initiatives-reading-list.md: repoint\n  the prev/next footers to the surviving nav chain after the v1\n  whitepaper page was removed.\n- concepts/asset-exchange.md, asset-transfer.md, data-sharing.md,\n  relay.md: correct weaver relative paths (user stories and\n  images-weaver-docs are one level up).\n- index.md, use-cases.md, references/specs.md: repoint whitepaper\n  links to the v2 page in the docs tree.\n\ndocs/docs/images: restore the assets that referenced the removed\nimages symlink (theme logo and favicon, index.md logos, architecture\nand vision diagrams) as tracked files alongside the whitepaper/ dir.\n\nBUILD.md, packages/cacti-plugin-ledger-connector-canton/README.md:\nuse absolute GitHub URLs for links that resolve on GitHub but not from\nthe mkdocs pages that snippet-include these files (cactus/build.md,\ncactus/packages/cacti-plugin-ledger-connector-canton.md).\n\nREADME-cactus.md: point the whitepaper entry at v2.\n\nREADME.md, CITATION.cff: add a Citation section with the\ncacti-whitepaper-2026 @techreport entry (authors: Rafael Belchior,\nVentrakaman Ramakrishna, Sandeep Nishad, Hyperledger Cacti\nContributors; Hyperledger Foundation, 2026) and machine-readable\nCITATION.cff metadata rendering the same report via preferred-citation.\n\n.github/workflows/docs-build-check.yml: build with --strict, the same\ngate deploy_docs.yml applies before publishing, so a warning that\nfails the deploy fails on the PR first; run the check when the files\nthe docs pages snippet-include change (root, package and extension\nmarkdown), not only under docs/.\n\nVerified: mkdocs build --strict exits clean (previously 12 warnings),\nthe whitepaper config builds, and all 208 local asset references in\nthe rendered pages resolve.\n\nAddresses #4596\n\nAssisted-by: zai:glm-5.4\nSigned-off-by: Rafael Belchior <rafael.belchior@tecnico.ulisboa.pt>",
          "timestamp": "2026-11-27T21:33:28Z",
          "url": "https://github.com/hyperledger-cacti/cacti/commit/e9affbc8f2ac9d8f11e07263c3bad9fd09e355fc"
        },
        "date": 1797840833602,
        "tool": "benchmarkjs",
        "benches": [
          {
            "name": "cmd-api-server_HTTP_GET_getOpenApiSpecV1",
            "value": 560,
            "range": "±3.17%",
            "unit": "ops/sec",
            "extra": "174 samples"
          },
          {
            "name": "cmd-api-server_gRPC_GetOpenApiSpecV1",
            "value": 721,
            "range": "±2.63%",
            "unit": "ops/sec",
            "extra": "184 samples"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "name": "Rafael Belchior",
            "username": "RafaelAPB",
            "email": "rafael.belchior@tecnico.ulisboa.pt"
          },
          "committer": {
            "name": "Rafael Belchior",
            "username": "RafaelAPB",
            "email": "RafaelAPB@users.noreply.github.com"
          },
          "id": "e9affbc8f2ac9d8f11e07263c3bad9fd09e355fc",
          "message": "docs: repair strict mkdocs build and cite whitepaper v2\n\nThe Deploy Docs (Github Pages) pipeline has failed on every main push\nsince 2026-09-14: `mkdocs build --strict` aborts with 12 warnings, and\nrun 46066094576 additionally hit a separate exit-5 failure in the SATP\nHermes docs step. The docs site (and with it the whitepaper v2 page)\nhas not published since. This change makes the strict gate pass and\nadds a citation for whitepaper v2.\n\ndocs/docs: fix the 12 strict-mode warnings.\n- cactus/contributing.md and\n  cactus/regulatory-and-industry-initiatives-reading-list.md: repoint\n  the prev/next footers to the surviving nav chain after the v1\n  whitepaper page was removed.\n- concepts/asset-exchange.md, asset-transfer.md, data-sharing.md,\n  relay.md: correct weaver relative paths (user stories and\n  images-weaver-docs are one level up).\n- index.md, use-cases.md, references/specs.md: repoint whitepaper\n  links to the v2 page in the docs tree.\n\ndocs/docs/images: restore the assets that referenced the removed\nimages symlink (theme logo and favicon, index.md logos, architecture\nand vision diagrams) as tracked files alongside the whitepaper/ dir.\n\nBUILD.md, packages/cacti-plugin-ledger-connector-canton/README.md:\nuse absolute GitHub URLs for links that resolve on GitHub but not from\nthe mkdocs pages that snippet-include these files (cactus/build.md,\ncactus/packages/cacti-plugin-ledger-connector-canton.md).\n\nREADME-cactus.md: point the whitepaper entry at v2.\n\nREADME.md, CITATION.cff: add a Citation section with the\ncacti-whitepaper-2026 @techreport entry (authors: Rafael Belchior,\nVentrakaman Ramakrishna, Sandeep Nishad, Hyperledger Cacti\nContributors; Hyperledger Foundation, 2026) and machine-readable\nCITATION.cff metadata rendering the same report via preferred-citation.\n\n.github/workflows/docs-build-check.yml: build with --strict, the same\ngate deploy_docs.yml applies before publishing, so a warning that\nfails the deploy fails on the PR first; run the check when the files\nthe docs pages snippet-include change (root, package and extension\nmarkdown), not only under docs/.\n\nVerified: mkdocs build --strict exits clean (previously 12 warnings),\nthe whitepaper config builds, and all 208 local asset references in\nthe rendered pages resolve.\n\nAddresses #4596\n\nAssisted-by: zai:glm-5.4\nSigned-off-by: Rafael Belchior <rafael.belchior@tecnico.ulisboa.pt>",
          "timestamp": "2026-11-27T21:33:28Z",
          "url": "https://github.com/hyperledger-cacti/cacti/commit/e9affbc8f2ac9d8f11e07263c3bad9fd09e355fc"
        },
        "date": 1797841297874,
        "tool": "benchmarkjs",
        "benches": [
          {
            "name": "plugin-ledger-connector-besu_HTTP_GET_getOpenApiSpecV1",
            "value": 1193,
            "range": "±2.55%",
            "unit": "ops/sec",
            "extra": "181 samples"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "name": "Rafael Belchior",
            "username": "RafaelAPB",
            "email": "rafael.belchior@tecnico.ulisboa.pt"
          },
          "committer": {
            "name": "Rafael Belchior",
            "username": "RafaelAPB",
            "email": "RafaelAPB@users.noreply.github.com"
          },
          "id": "e9affbc8f2ac9d8f11e07263c3bad9fd09e355fc",
          "message": "docs: repair strict mkdocs build and cite whitepaper v2\n\nThe Deploy Docs (Github Pages) pipeline has failed on every main push\nsince 2026-09-14: `mkdocs build --strict` aborts with 12 warnings, and\nrun 46066094576 additionally hit a separate exit-5 failure in the SATP\nHermes docs step. The docs site (and with it the whitepaper v2 page)\nhas not published since. This change makes the strict gate pass and\nadds a citation for whitepaper v2.\n\ndocs/docs: fix the 12 strict-mode warnings.\n- cactus/contributing.md and\n  cactus/regulatory-and-industry-initiatives-reading-list.md: repoint\n  the prev/next footers to the surviving nav chain after the v1\n  whitepaper page was removed.\n- concepts/asset-exchange.md, asset-transfer.md, data-sharing.md,\n  relay.md: correct weaver relative paths (user stories and\n  images-weaver-docs are one level up).\n- index.md, use-cases.md, references/specs.md: repoint whitepaper\n  links to the v2 page in the docs tree.\n\ndocs/docs/images: restore the assets that referenced the removed\nimages symlink (theme logo and favicon, index.md logos, architecture\nand vision diagrams) as tracked files alongside the whitepaper/ dir.\n\nBUILD.md, packages/cacti-plugin-ledger-connector-canton/README.md:\nuse absolute GitHub URLs for links that resolve on GitHub but not from\nthe mkdocs pages that snippet-include these files (cactus/build.md,\ncactus/packages/cacti-plugin-ledger-connector-canton.md).\n\nREADME-cactus.md: point the whitepaper entry at v2.\n\nREADME.md, CITATION.cff: add a Citation section with the\ncacti-whitepaper-2026 @techreport entry (authors: Rafael Belchior,\nVentrakaman Ramakrishna, Sandeep Nishad, Hyperledger Cacti\nContributors; Hyperledger Foundation, 2026) and machine-readable\nCITATION.cff metadata rendering the same report via preferred-citation.\n\n.github/workflows/docs-build-check.yml: build with --strict, the same\ngate deploy_docs.yml applies before publishing, so a warning that\nfails the deploy fails on the PR first; run the check when the files\nthe docs pages snippet-include change (root, package and extension\nmarkdown), not only under docs/.\n\nVerified: mkdocs build --strict exits clean (previously 12 warnings),\nthe whitepaper config builds, and all 208 local asset references in\nthe rendered pages resolve.\n\nAddresses #4596\n\nAssisted-by: zai:glm-5.4\nSigned-off-by: Rafael Belchior <rafael.belchior@tecnico.ulisboa.pt>",
          "timestamp": "2026-11-27T21:33:28Z",
          "url": "https://github.com/hyperledger-cacti/cacti/commit/e9affbc8f2ac9d8f11e07263c3bad9fd09e355fc"
        },
        "date": 1798100190648,
        "tool": "benchmarkjs",
        "benches": [
          {
            "name": "cmd-api-server_HTTP_GET_getOpenApiSpecV1",
            "value": 80.52,
            "range": "±12.15%",
            "unit": "ops/sec",
            "extra": "151 samples"
          },
          {
            "name": "cmd-api-server_gRPC_GetOpenApiSpecV1",
            "value": 74.22,
            "range": "±11.03%",
            "unit": "ops/sec",
            "extra": "155 samples"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "name": "Rafael Belchior",
            "username": "RafaelAPB",
            "email": "rafael.belchior@tecnico.ulisboa.pt"
          },
          "committer": {
            "name": "Rafael Belchior",
            "username": "RafaelAPB",
            "email": "RafaelAPB@users.noreply.github.com"
          },
          "id": "e9affbc8f2ac9d8f11e07263c3bad9fd09e355fc",
          "message": "docs: repair strict mkdocs build and cite whitepaper v2\n\nThe Deploy Docs (Github Pages) pipeline has failed on every main push\nsince 2026-09-14: `mkdocs build --strict` aborts with 12 warnings, and\nrun 46066094576 additionally hit a separate exit-5 failure in the SATP\nHermes docs step. The docs site (and with it the whitepaper v2 page)\nhas not published since. This change makes the strict gate pass and\nadds a citation for whitepaper v2.\n\ndocs/docs: fix the 12 strict-mode warnings.\n- cactus/contributing.md and\n  cactus/regulatory-and-industry-initiatives-reading-list.md: repoint\n  the prev/next footers to the surviving nav chain after the v1\n  whitepaper page was removed.\n- concepts/asset-exchange.md, asset-transfer.md, data-sharing.md,\n  relay.md: correct weaver relative paths (user stories and\n  images-weaver-docs are one level up).\n- index.md, use-cases.md, references/specs.md: repoint whitepaper\n  links to the v2 page in the docs tree.\n\ndocs/docs/images: restore the assets that referenced the removed\nimages symlink (theme logo and favicon, index.md logos, architecture\nand vision diagrams) as tracked files alongside the whitepaper/ dir.\n\nBUILD.md, packages/cacti-plugin-ledger-connector-canton/README.md:\nuse absolute GitHub URLs for links that resolve on GitHub but not from\nthe mkdocs pages that snippet-include these files (cactus/build.md,\ncactus/packages/cacti-plugin-ledger-connector-canton.md).\n\nREADME-cactus.md: point the whitepaper entry at v2.\n\nREADME.md, CITATION.cff: add a Citation section with the\ncacti-whitepaper-2026 @techreport entry (authors: Rafael Belchior,\nVentrakaman Ramakrishna, Sandeep Nishad, Hyperledger Cacti\nContributors; Hyperledger Foundation, 2026) and machine-readable\nCITATION.cff metadata rendering the same report via preferred-citation.\n\n.github/workflows/docs-build-check.yml: build with --strict, the same\ngate deploy_docs.yml applies before publishing, so a warning that\nfails the deploy fails on the PR first; run the check when the files\nthe docs pages snippet-include change (root, package and extension\nmarkdown), not only under docs/.\n\nVerified: mkdocs build --strict exits clean (previously 12 warnings),\nthe whitepaper config builds, and all 208 local asset references in\nthe rendered pages resolve.\n\nAddresses #4596\n\nAssisted-by: zai:glm-5.4\nSigned-off-by: Rafael Belchior <rafael.belchior@tecnico.ulisboa.pt>",
          "timestamp": "2026-11-27T21:33:28Z",
          "url": "https://github.com/hyperledger-cacti/cacti/commit/e9affbc8f2ac9d8f11e07263c3bad9fd09e355fc"
        },
        "date": 1798100325359,
        "tool": "benchmarkjs",
        "benches": [
          {
            "name": "plugin-ledger-connector-besu_HTTP_GET_getOpenApiSpecV1",
            "value": 817,
            "range": "±3.19%",
            "unit": "ops/sec",
            "extra": "180 samples"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "name": "Rafael Belchior",
            "username": "RafaelAPB",
            "email": "rafael.belchior@tecnico.ulisboa.pt"
          },
          "committer": {
            "name": "Rafael Belchior",
            "username": "RafaelAPB",
            "email": "RafaelAPB@users.noreply.github.com"
          },
          "id": "e9affbc8f2ac9d8f11e07263c3bad9fd09e355fc",
          "message": "docs: repair strict mkdocs build and cite whitepaper v2\n\nThe Deploy Docs (Github Pages) pipeline has failed on every main push\nsince 2026-09-14: `mkdocs build --strict` aborts with 12 warnings, and\nrun 46066094576 additionally hit a separate exit-5 failure in the SATP\nHermes docs step. The docs site (and with it the whitepaper v2 page)\nhas not published since. This change makes the strict gate pass and\nadds a citation for whitepaper v2.\n\ndocs/docs: fix the 12 strict-mode warnings.\n- cactus/contributing.md and\n  cactus/regulatory-and-industry-initiatives-reading-list.md: repoint\n  the prev/next footers to the surviving nav chain after the v1\n  whitepaper page was removed.\n- concepts/asset-exchange.md, asset-transfer.md, data-sharing.md,\n  relay.md: correct weaver relative paths (user stories and\n  images-weaver-docs are one level up).\n- index.md, use-cases.md, references/specs.md: repoint whitepaper\n  links to the v2 page in the docs tree.\n\ndocs/docs/images: restore the assets that referenced the removed\nimages symlink (theme logo and favicon, index.md logos, architecture\nand vision diagrams) as tracked files alongside the whitepaper/ dir.\n\nBUILD.md, packages/cacti-plugin-ledger-connector-canton/README.md:\nuse absolute GitHub URLs for links that resolve on GitHub but not from\nthe mkdocs pages that snippet-include these files (cactus/build.md,\ncactus/packages/cacti-plugin-ledger-connector-canton.md).\n\nREADME-cactus.md: point the whitepaper entry at v2.\n\nREADME.md, CITATION.cff: add a Citation section with the\ncacti-whitepaper-2026 @techreport entry (authors: Rafael Belchior,\nVentrakaman Ramakrishna, Sandeep Nishad, Hyperledger Cacti\nContributors; Hyperledger Foundation, 2026) and machine-readable\nCITATION.cff metadata rendering the same report via preferred-citation.\n\n.github/workflows/docs-build-check.yml: build with --strict, the same\ngate deploy_docs.yml applies before publishing, so a warning that\nfails the deploy fails on the PR first; run the check when the files\nthe docs pages snippet-include change (root, package and extension\nmarkdown), not only under docs/.\n\nVerified: mkdocs build --strict exits clean (previously 12 warnings),\nthe whitepaper config builds, and all 208 local asset references in\nthe rendered pages resolve.\n\nAddresses #4596\n\nAssisted-by: zai:glm-5.4\nSigned-off-by: Rafael Belchior <rafael.belchior@tecnico.ulisboa.pt>",
          "timestamp": "2026-11-27T21:33:28Z",
          "url": "https://github.com/hyperledger-cacti/cacti/commit/e9affbc8f2ac9d8f11e07263c3bad9fd09e355fc"
        },
        "date": 1798445625996,
        "tool": "benchmarkjs",
        "benches": [
          {
            "name": "cmd-api-server_HTTP_GET_getOpenApiSpecV1",
            "value": 1007,
            "range": "±3.54%",
            "unit": "ops/sec",
            "extra": "179 samples"
          },
          {
            "name": "cmd-api-server_gRPC_GetOpenApiSpecV1",
            "value": 1245,
            "range": "±4.46%",
            "unit": "ops/sec",
            "extra": "180 samples"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "name": "Rafael Belchior",
            "username": "RafaelAPB",
            "email": "rafael.belchior@tecnico.ulisboa.pt"
          },
          "committer": {
            "name": "Rafael Belchior",
            "username": "RafaelAPB",
            "email": "RafaelAPB@users.noreply.github.com"
          },
          "id": "e9affbc8f2ac9d8f11e07263c3bad9fd09e355fc",
          "message": "docs: repair strict mkdocs build and cite whitepaper v2\n\nThe Deploy Docs (Github Pages) pipeline has failed on every main push\nsince 2026-09-14: `mkdocs build --strict` aborts with 12 warnings, and\nrun 46066094576 additionally hit a separate exit-5 failure in the SATP\nHermes docs step. The docs site (and with it the whitepaper v2 page)\nhas not published since. This change makes the strict gate pass and\nadds a citation for whitepaper v2.\n\ndocs/docs: fix the 12 strict-mode warnings.\n- cactus/contributing.md and\n  cactus/regulatory-and-industry-initiatives-reading-list.md: repoint\n  the prev/next footers to the surviving nav chain after the v1\n  whitepaper page was removed.\n- concepts/asset-exchange.md, asset-transfer.md, data-sharing.md,\n  relay.md: correct weaver relative paths (user stories and\n  images-weaver-docs are one level up).\n- index.md, use-cases.md, references/specs.md: repoint whitepaper\n  links to the v2 page in the docs tree.\n\ndocs/docs/images: restore the assets that referenced the removed\nimages symlink (theme logo and favicon, index.md logos, architecture\nand vision diagrams) as tracked files alongside the whitepaper/ dir.\n\nBUILD.md, packages/cacti-plugin-ledger-connector-canton/README.md:\nuse absolute GitHub URLs for links that resolve on GitHub but not from\nthe mkdocs pages that snippet-include these files (cactus/build.md,\ncactus/packages/cacti-plugin-ledger-connector-canton.md).\n\nREADME-cactus.md: point the whitepaper entry at v2.\n\nREADME.md, CITATION.cff: add a Citation section with the\ncacti-whitepaper-2026 @techreport entry (authors: Rafael Belchior,\nVentrakaman Ramakrishna, Sandeep Nishad, Hyperledger Cacti\nContributors; Hyperledger Foundation, 2026) and machine-readable\nCITATION.cff metadata rendering the same report via preferred-citation.\n\n.github/workflows/docs-build-check.yml: build with --strict, the same\ngate deploy_docs.yml applies before publishing, so a warning that\nfails the deploy fails on the PR first; run the check when the files\nthe docs pages snippet-include change (root, package and extension\nmarkdown), not only under docs/.\n\nVerified: mkdocs build --strict exits clean (previously 12 warnings),\nthe whitepaper config builds, and all 208 local asset references in\nthe rendered pages resolve.\n\nAddresses #4596\n\nAssisted-by: zai:glm-5.4\nSigned-off-by: Rafael Belchior <rafael.belchior@tecnico.ulisboa.pt>",
          "timestamp": "2026-11-27T21:33:28Z",
          "url": "https://github.com/hyperledger-cacti/cacti/commit/e9affbc8f2ac9d8f11e07263c3bad9fd09e355fc"
        },
        "date": 1798446033429,
        "tool": "benchmarkjs",
        "benches": [
          {
            "name": "plugin-ledger-connector-besu_HTTP_GET_getOpenApiSpecV1",
            "value": 829,
            "range": "±3.33%",
            "unit": "ops/sec",
            "extra": "182 samples"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "name": "Rafael Belchior",
            "username": "RafaelAPB",
            "email": "rafael.belchior@tecnico.ulisboa.pt"
          },
          "committer": {
            "name": "Rafael Belchior",
            "username": "RafaelAPB",
            "email": "RafaelAPB@users.noreply.github.com"
          },
          "id": "e9affbc8f2ac9d8f11e07263c3bad9fd09e355fc",
          "message": "docs: repair strict mkdocs build and cite whitepaper v2\n\nThe Deploy Docs (Github Pages) pipeline has failed on every main push\nsince 2026-09-14: `mkdocs build --strict` aborts with 12 warnings, and\nrun 46066094576 additionally hit a separate exit-5 failure in the SATP\nHermes docs step. The docs site (and with it the whitepaper v2 page)\nhas not published since. This change makes the strict gate pass and\nadds a citation for whitepaper v2.\n\ndocs/docs: fix the 12 strict-mode warnings.\n- cactus/contributing.md and\n  cactus/regulatory-and-industry-initiatives-reading-list.md: repoint\n  the prev/next footers to the surviving nav chain after the v1\n  whitepaper page was removed.\n- concepts/asset-exchange.md, asset-transfer.md, data-sharing.md,\n  relay.md: correct weaver relative paths (user stories and\n  images-weaver-docs are one level up).\n- index.md, use-cases.md, references/specs.md: repoint whitepaper\n  links to the v2 page in the docs tree.\n\ndocs/docs/images: restore the assets that referenced the removed\nimages symlink (theme logo and favicon, index.md logos, architecture\nand vision diagrams) as tracked files alongside the whitepaper/ dir.\n\nBUILD.md, packages/cacti-plugin-ledger-connector-canton/README.md:\nuse absolute GitHub URLs for links that resolve on GitHub but not from\nthe mkdocs pages that snippet-include these files (cactus/build.md,\ncactus/packages/cacti-plugin-ledger-connector-canton.md).\n\nREADME-cactus.md: point the whitepaper entry at v2.\n\nREADME.md, CITATION.cff: add a Citation section with the\ncacti-whitepaper-2026 @techreport entry (authors: Rafael Belchior,\nVentrakaman Ramakrishna, Sandeep Nishad, Hyperledger Cacti\nContributors; Hyperledger Foundation, 2026) and machine-readable\nCITATION.cff metadata rendering the same report via preferred-citation.\n\n.github/workflows/docs-build-check.yml: build with --strict, the same\ngate deploy_docs.yml applies before publishing, so a warning that\nfails the deploy fails on the PR first; run the check when the files\nthe docs pages snippet-include change (root, package and extension\nmarkdown), not only under docs/.\n\nVerified: mkdocs build --strict exits clean (previously 12 warnings),\nthe whitepaper config builds, and all 208 local asset references in\nthe rendered pages resolve.\n\nAddresses #4596\n\nAssisted-by: zai:glm-5.4\nSigned-off-by: Rafael Belchior <rafael.belchior@tecnico.ulisboa.pt>",
          "timestamp": "2026-11-27T21:33:28Z",
          "url": "https://github.com/hyperledger-cacti/cacti/commit/e9affbc8f2ac9d8f11e07263c3bad9fd09e355fc"
        },
        "date": 1798704881586,
        "tool": "benchmarkjs",
        "benches": [
          {
            "name": "cmd-api-server_HTTP_GET_getOpenApiSpecV1",
            "value": 580,
            "range": "±2.83%",
            "unit": "ops/sec",
            "extra": "175 samples"
          },
          {
            "name": "cmd-api-server_gRPC_GetOpenApiSpecV1",
            "value": 659,
            "range": "±2.23%",
            "unit": "ops/sec",
            "extra": "182 samples"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "name": "Rafael Belchior",
            "username": "RafaelAPB",
            "email": "rafael.belchior@tecnico.ulisboa.pt"
          },
          "committer": {
            "name": "Rafael Belchior",
            "username": "RafaelAPB",
            "email": "RafaelAPB@users.noreply.github.com"
          },
          "id": "e9affbc8f2ac9d8f11e07263c3bad9fd09e355fc",
          "message": "docs: repair strict mkdocs build and cite whitepaper v2\n\nThe Deploy Docs (Github Pages) pipeline has failed on every main push\nsince 2026-09-14: `mkdocs build --strict` aborts with 12 warnings, and\nrun 46066094576 additionally hit a separate exit-5 failure in the SATP\nHermes docs step. The docs site (and with it the whitepaper v2 page)\nhas not published since. This change makes the strict gate pass and\nadds a citation for whitepaper v2.\n\ndocs/docs: fix the 12 strict-mode warnings.\n- cactus/contributing.md and\n  cactus/regulatory-and-industry-initiatives-reading-list.md: repoint\n  the prev/next footers to the surviving nav chain after the v1\n  whitepaper page was removed.\n- concepts/asset-exchange.md, asset-transfer.md, data-sharing.md,\n  relay.md: correct weaver relative paths (user stories and\n  images-weaver-docs are one level up).\n- index.md, use-cases.md, references/specs.md: repoint whitepaper\n  links to the v2 page in the docs tree.\n\ndocs/docs/images: restore the assets that referenced the removed\nimages symlink (theme logo and favicon, index.md logos, architecture\nand vision diagrams) as tracked files alongside the whitepaper/ dir.\n\nBUILD.md, packages/cacti-plugin-ledger-connector-canton/README.md:\nuse absolute GitHub URLs for links that resolve on GitHub but not from\nthe mkdocs pages that snippet-include these files (cactus/build.md,\ncactus/packages/cacti-plugin-ledger-connector-canton.md).\n\nREADME-cactus.md: point the whitepaper entry at v2.\n\nREADME.md, CITATION.cff: add a Citation section with the\ncacti-whitepaper-2026 @techreport entry (authors: Rafael Belchior,\nVentrakaman Ramakrishna, Sandeep Nishad, Hyperledger Cacti\nContributors; Hyperledger Foundation, 2026) and machine-readable\nCITATION.cff metadata rendering the same report via preferred-citation.\n\n.github/workflows/docs-build-check.yml: build with --strict, the same\ngate deploy_docs.yml applies before publishing, so a warning that\nfails the deploy fails on the PR first; run the check when the files\nthe docs pages snippet-include change (root, package and extension\nmarkdown), not only under docs/.\n\nVerified: mkdocs build --strict exits clean (previously 12 warnings),\nthe whitepaper config builds, and all 208 local asset references in\nthe rendered pages resolve.\n\nAddresses #4596\n\nAssisted-by: zai:glm-5.4\nSigned-off-by: Rafael Belchior <rafael.belchior@tecnico.ulisboa.pt>",
          "timestamp": "2026-11-27T21:33:28Z",
          "url": "https://github.com/hyperledger-cacti/cacti/commit/e9affbc8f2ac9d8f11e07263c3bad9fd09e355fc"
        },
        "date": 1798705121569,
        "tool": "benchmarkjs",
        "benches": [
          {
            "name": "plugin-ledger-connector-besu_HTTP_GET_getOpenApiSpecV1",
            "value": 875,
            "range": "±3.19%",
            "unit": "ops/sec",
            "extra": "181 samples"
          }
        ]
      }
    ]
  }
}