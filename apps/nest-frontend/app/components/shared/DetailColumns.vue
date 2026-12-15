<template>
  <div class="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
    <div class="grid grid-cols-[minmax(0,1fr)] content-start gap-6">
      <slot />
    </div>
    <aside class="order-first grid grid-cols-[minmax(0,1fr)] content-start gap-6 lg:order-none">
      <slot name="aside" />
    </aside>
  </div>
</template>
