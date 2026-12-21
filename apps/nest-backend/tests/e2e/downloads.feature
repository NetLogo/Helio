@contract @downloads
Feature: Package popularity
  Scenario: Popularity includes the previous 30 complete UTC days
    Given three packages with different publication dates and download histories
    When the daily download job processes yesterday's requests
    Then recent and popular packages appear in their respective orders
    And visitors can page through matching packages with counts but no visitor data

  @integrity
  Scenario: A shared bundle counts once per package
    Given two packages share the same bundle across three releases
    When the daily download job processes yesterday's requests
    Then each package receives the same two downloads
