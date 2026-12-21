@contract
Feature: Discover and install packages from NetLogo
  Scenario: Resolve mixed package requests in their original order
    Given CSV Tools has two published releases and a pending update
    When NetLogo requests the latest release, an unknown package, two pins and a pending version
    Then resolution preserves each request and identifies only installable releases
    And the shorthand pin downloads the original ZIP and lockfile

  @security
  Scenario: Public discovery reveals only published releases and public author details
    Given CSV Tools has two published releases and a pending update
    Then search and detail show both published releases without the author's email
    And the pending update has no public version page

  Scenario: Resolution enforces the dependency request limit
    Then NetLogo can resolve the maximum number of specs but no more
