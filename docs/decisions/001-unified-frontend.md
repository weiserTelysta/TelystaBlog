# ADR-001 · Telysta Unified Frontend Architecture

**Status:** Accepted  
**Date:** 2026-12-03  
**Decision:** Adopt a Unified Production Frontend  
**Scope:** Entire TelystaBlog Repository

## 1. Background

Telysta has evolved through several development stages.

The original Astro frontend was developed first. Backend services, content systems, book readers, resource management and Cloudflare Workers were subsequently introduced.

A later frontend redesign introduced Design Lab, which now provides the implementation of several major production pages.

As a result, the repository currently contains two Astro frontend projects with bidirectional dependencies and a combined production build process.

This architecture reflects the project's development history rather than its current product requirements.

We have decided to undertake a full-scale repository refactoring.

## 2. Architectural Decision

We formally adopt a unified production frontend architecture.

The repository-root Astro application will become the sole production frontend application.

Approved Design Lab pages, components, layouts, styles and business functionality will be progressively integrated into the root application.

The existing root Astro project is the engineering foundation, not a mandate to preserve its legacy UI implementation.

The new Design Lab visual direction and approved production interfaces remain the design and product baseline.

Design Lab will transition into a design research, prototyping and visual verification workspace. It will no longer independently compile and overwrite production pages.

The final production build must have one authoritative frontend compilation and routing source.

## 3. Backend Independence

Cloudflare Workers remain independent backend services.

The following systems retain their independent responsibilities:

- Console Worker
- Library Gateway Worker
- D1
- R2
- Durable Objects

Frontend applications communicate with backend services through explicit API contracts.

Frontend components must not import backend implementation details.

Workers must not depend on frontend components, layouts or browser-specific implementations.

Shared contracts and pure business logic may be extracted when there is a genuine cross-runtime requirement.

## 4. Source Code Reconstruction

The existing src directory must undergo a substantial architectural review and refactoring.

The objective is to establish clear ownership for:

- Routes and layouts
- Business features
- Reusable UI components
- Design tokens and styles
- Content collections
- Build-time processing
- Browser runtime logic
- Shared business logic
- Configuration
- Assets and generated resources
- Third-party integrations

The existing design-lab/src modules must be reviewed and migrated according to their actual responsibilities.

Do not preserve obsolete implementations solely because they are part of the historical structure.

Do not merge unrelated modules simply because their names or implementations appear similar.

## 5. Content and Compatibility

Existing content and public interfaces must remain compatible.

The refactoring must protect:

- Article identifiers and permanent URLs
- Historical redirects
- Giscus comment identifiers
- Book catalog and reading routes
- Resource archive URLs
- RSS and sitemap
- Search indexes
- Public API contracts
- Existing authentication and authorization behavior
- CDN and R2 resource references

The content source of truth must remain independent of presentation components.

Moving content directories requires separate compatibility verification.

## 6. Implementation Authorization

Substantial internal code modifications are authorized.

This includes:

- Directory restructuring
- Component reconstruction
- Module extraction
- Duplicate implementation removal
- Dependency direction correction
- CSS and design-system consolidation
- Build pipeline simplification
- Configuration consolidation
- Legacy implementation retirement

The implementation must proceed through independently reviewable stages.

The existing dual-build process must remain available as a transitional baseline until the unified frontend has demonstrated functional and production-output parity.

Do not remove the old implementation before its replacement has passed regression testing.

## 7. Data and Infrastructure Protection

This decision does not authorize:

- Production deployment
- D1 schema changes or data deletion
- R2 object deletion or migration
- Production account modifications
- Domain or DNS changes
- Unapproved Worker deployment

Infrastructure changes require separate review and authorization.

## 8. Required Acceptance Criteria

The refactoring is complete only when:

1. There is one authoritative production Astro application.
2. Production pages are no longer compiled and overlaid from two independent frontend applications.
3. All existing public routes and compatibility contracts are verified.
4. Frontend, backend and shared modules have explicit boundaries.
5. Content ownership is clear.
6. Duplicate business logic has been consolidated where appropriate.
7. Legacy implementations have been removed only after successful migration.
8. Clean installation and production builds succeed.
9. Final production output passes automated Chromium and WebKit regression tests.
10. Documentation accurately reflects the new architecture.

## 9. Execution and Reporting

Each phase must provide:

- Modified file inventory
- Architectural changes
- Migration rationale
- Test coverage and results
- Compatibility verification
- Remaining technical debt
- Rollback instructions

The final result must be a maintainable publishing platform rather than merely a smaller repository.

**This ADR supersedes previous assumptions that the two production frontend applications should be maintained indefinitely.**