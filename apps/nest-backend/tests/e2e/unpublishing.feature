@integrity @unpublishing
Feature: Withdraw a published package version
  Background:
    Given a moderator is signed in to withdraw releases

  Scenario: A previous version becomes the default release
    Given the two latest map releases are downloadable
    When the moderator withdraws "maps" version "1.1.0"
    Then the previous map release is offered in discovery and resolution
    And the withdrawn ZIP and lockfile are no longer public

  Scenario: Identical bundles survive until the last package withdraws them
    Given two packages publish the same ZIP
    When the moderator withdraws "original" version "1.2.0"
    Then the other package still serves the ZIP
    When the moderator withdraws "companion" version "1.2.0"
    Then the shared ZIP is no longer public

  Scenario: Withdrawing every release preserves ownership and history
    Given a package with a single release has 17 downloads
    When the moderator withdraws "restored" version "1.0.0"
    Then the package disappears from discovery and cannot be installed
    And neither the original version nor the package name can be claimed again
    And a subsequent release retains the 17 downloads
