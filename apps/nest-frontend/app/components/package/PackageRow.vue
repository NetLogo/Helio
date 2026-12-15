<script setup lang="ts">
import type { PackageListItem } from "~/features/packages/types";

defineProps<{ item: PackageListItem }>();
</script>

<template>
  <LinkListRow
    :to="buildPackagePath(item.name)"
    :name="item.name"
    :version="item.versions[0]"
    :author="item.author.name"
    :date-label="packageLiterals.list.published"
    :datetime="item.publishedAt"
    :description="item.shortDescription"
  />
</template>
