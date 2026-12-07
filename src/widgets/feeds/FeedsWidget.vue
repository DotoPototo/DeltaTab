<template>
  <WidgetCard :resource="resource">
    <template #actions>
      <SegmentedControl v-if="config.sources.length > 1" v-model="tab" size="sm" label="Feed source" :options="tabs" />
    </template>

    <p v-if="partialErrors" class="feed-warning">
      <Icon icon="material-symbols:warning-outline-rounded" />
      {{ partialErrors }}
    </p>

    <EmptyState
      v-if="!config.sources.length"
      icon="material-symbols:rss-feed-rounded"
      title="No sources yet"
      text="Add Hacker News, subreddits or any RSS feed."
    >
      <AppButton size="sm" label="Add sources" @click="openSettings" />
    </EmptyState>
    <EmptyState
      v-else-if="!items.length && resource.hydrated && !resource.loading"
      compact
      icon="material-symbols:inbox-outline-rounded"
      title="Nothing to show"
      :text="resource.error ? undefined : 'All caught up.'"
    />

    <ol v-else class="tiles" :class="{ compact: config.density === 'compact' }">
      <li v-for="item in items" :key="item.id" class="tile link-row feed-item" :class="{ read: readIds.has(item.id) }">
        <ExternalLink :href="opens(item)" class="tile-title link-row-main feed-title" @click="markRead(item.id)" @auxclick.middle="markRead(item.id)">
          <span v-if="fresh.has(item.id)" class="feed-new" title="New since you last looked" />{{ item.title }}
        </ExternalLink>
        <div class="tile-meta">
          <span v-if="tab === ALL" class="feed-source" :data-kind="sources.get(item.source)?.kind">{{ item.tag ?? sourceLabel(item.source) }}</span>
          <span v-else-if="item.tag" class="accent">{{ item.tag }}</span>
          <ExternalLink
            v-if="opens(item) !== item.url"
            :href="item.url"
            class="feed-domain"
            :title="`Open the article on ${hostname(item.url)}`"
            @click="markRead(item.id)"
            @auxclick.middle="markRead(item.id)"
            >{{ hostname(item.url) }}</ExternalLink
          >
          <span v-else class="feed-domain">{{ hostname(item.url) }}</span>
          <span v-if="item.score !== undefined" class="feed-stat feed-score tabular"
            ><Icon icon="material-symbols:arrow-upward-rounded" />{{ formatCompact(item.score) }}</span
          >
          <span v-if="item.comments !== undefined" class="feed-stat tabular"
            ><Icon icon="material-symbols:mode-comment-rounded" />{{ formatCompact(item.comments) }}</span
          >
          <span v-if="item.time" class="feed-stat feed-time tabular"><Icon icon="material-symbols:schedule-rounded" />{{ formatAge(item.time, now) }}</span>
        </div>
      </li>
    </ol>
  </WidgetCard>
</template>

<script setup lang="ts">
import AppButton from '@/components/base/AppButton.vue';
import Icon from '@/components/base/AppIcon.vue';
import EmptyState from '@/components/base/EmptyState.vue';
import ExternalLink from '@/components/base/ExternalLink.vue';
import SegmentedControl from '@/components/base/SegmentedControl.vue';
import WidgetCard from '@/components/dashboard/WidgetCard.vue';
import { useNow } from '@/composables/useNow';
import { hostname } from '@/libs/text';
import { formatAge, formatCompact } from '@/libs/time';
import { useWidget } from '@/widgets/context';
import { markRead, readIds } from './readState';
import type { FeedItem } from './sources';
import { ALL, useFeeds } from './useFeeds';

const { config, sources, resource, tab, tabs, items, partialErrors, fresh } = useFeeds();
const { openSettings } = useWidget();
const now = useNow();

const sourceLabel = (key: string) => sources.value.get(key)?.label ?? '';
// Stories from Hacker News, Reddit and Lobsters open at their discussion; a feed's own posts open the post itself.
const opens = (item: FeedItem) => (sources.value.get(item.source)?.kind === 'rss' ? item.url : (item.discussionUrl ?? item.url));
</script>

<style scoped>
/* The sources' own colours, not the theme's. */
.tiles {
  --brand-hn: #ff6600;
  --brand-lobsters: #c0392b;
}

/* Up to a hundred items render on first open; those past the first screenful are laid out only once scrolled to. */
.feed-item:nth-child(n + 9) {
  content-visibility: auto;
  contain-intrinsic-size: auto none auto 5rem;
}

.compact {
  gap: 0;
}

.compact .feed-item {
  padding: 0.45rem 0.25rem;
  border: none;
  border-radius: 0;
  background: none;
}

.compact .feed-item + .feed-item {
  border-top: 1px solid var(--border);
}

.compact .feed-item:hover {
  background: var(--surface-raised);
}

.compact .feed-title {
  font-size: 0.82rem;
}

.compact :deep(.tile-meta) {
  margin-top: 0.2rem;
}

.feed-title {
  display: block;
}

.feed-title:hover {
  color: var(--accent-strong);
}

.read .feed-title {
  color: var(--text-faint);
}

@media (forced-colors: active) {
  .feed-new {
    background: Highlight;
  }
}

.feed-new {
  display: inline-block;
  width: 7px;
  height: 7px;
  margin: 0 0.45rem 0.12rem 0;
  border-radius: 50%;
  background: var(--accent);
  vertical-align: middle;
}

.feed-source {
  color: color-mix(in oklab, var(--source, var(--accent)) 75%, var(--text));
  font-weight: 600;
}

.feed-source[data-kind='hn'] {
  --source: var(--brand-hn);
}

.feed-source[data-kind='lobsters'] {
  --source: var(--brand-lobsters);
}

.feed-domain {
  max-width: 14rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.feed-stat {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.feed-score {
  color: color-mix(in oklab, var(--brand-hn) 75%, var(--text));
}

a.feed-domain:hover {
  color: var(--accent);
  text-decoration: underline;
}

.feed-time {
  margin-left: auto;
}

.feed-warning {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  margin-bottom: 0.5rem;
  font-size: var(--text-xs);
  color: var(--warning);
}
</style>
