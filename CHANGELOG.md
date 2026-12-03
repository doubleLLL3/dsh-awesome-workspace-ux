# Changelog

All notable changes to this plugin are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.5.5]

### Changed

- The 「置顶区」 shelf now stops at five rows and folds the rest behind a
  `展开 +N` toggle (`aria-expanded`, flips to 收起). The workspace list below is
  its own scroll area, so an unbounded shelf crowded it out.

## [1.5.4]

### Changed

- Shelf rows delegate instead of duplicating: the archive button and the
  section-local multi-select are gone, and clicking a row opens the conversation
  and reveals it in the workspace tree (collapsed owner group expanded, row
  scrolled into view and highlighted briefly).
- The ordering switch no longer rewrites the sidebar view and never reloads the
  window. Its description now tells the user which view options show the order.

## [1.5.3]

### Fixed

- Shelf reordering uses native HTML5 drag (the previous pointer-based handler was
  swallowed by the row's own click handling, so dragging looked broken).

## [1.5.2]

### Added

- Market metadata (`locale/*.json`, `docs/DETAIL.md`, `docs/preview.svg`,
  `icon.svg`) and a publish workflow.

## [1.5.1]

### Added

- Right-click / hover pinning for workspaces, ordered explicitly and draggable.
- Live feature switches: every feature tears its patch down and rebuilds instead
  of reloading the window.

## [1.5.0]

### Added

- Pinning is independent of the sort switch; the pinned half always lifts.
- Shelf rows gained archive and unpin actions (removed again in 1.5.4).

## [1.4.0]

### Added

- First public shape: three features in one bundle, settings page, contract check.

[1.5.5]: https://github.com/doubleLLL3/dsh-awesome-workspace-ux/compare/v1.5.4...v1.5.5
[1.5.4]: https://github.com/doubleLLL3/dsh-awesome-workspace-ux/compare/v1.5.3...v1.5.4
[1.5.3]: https://github.com/doubleLLL3/dsh-awesome-workspace-ux/compare/v1.5.2...v1.5.3
[1.5.2]: https://github.com/doubleLLL3/dsh-awesome-workspace-ux/compare/v1.5.1...v1.5.2
[1.5.1]: https://github.com/doubleLLL3/dsh-awesome-workspace-ux/compare/v1.5.0...v1.5.1
[1.5.0]: https://github.com/doubleLLL3/dsh-awesome-workspace-ux/compare/v1.4.0...v1.5.0
[1.4.0]: https://github.com/doubleLLL3/dsh-awesome-workspace-ux/releases/tag/v1.4.0
