/**
 * 📦 نمای عمومی موتور اینفوگرافیک — بند ۱۱ پرامپت استاد: «موتور تولید اینفوگرافیک به‌صورت
 * یک ماژول مستقل و قابل توسعه… برای تمام نوبت‌های خبری قابل استفاده باشد و به یک ساعت یا
 * موضوع خاص وابسته نباشد». bot.ts فقط از همین دروازه می‌خواند.
 */
export type {
  InfoCycle, InfoMasthead, InfoStory, InfoTopicPanel, InfoKeyNumber,
  InfoCatRow, InfoRhythmRow, InfographicSpec, InfographicIssue,
} from './spec';
export {
  CYCLE_ORDER, CYCLE_CODE, CYCLE_LABEL, reportIdOf, editionLabel, buildIssueCaption,
} from './spec';
export {
  CYCLE_DUE_HOUR, JALALI_MONTHS_FA, seasonOf, isSeasonEndDay,
  cycleKeyOf, dueInfographicCycle, keysToMarkOnPublish, cycleHeadline,
  weekStartOffsetDays, jalaliMonthsOfCycle,
  type CycleClock,
} from './cycles';
export {
  INFO_ARCHIVE_CAP, INFO_RECORD_TOP_CAP,
  type ArchivedStory, type InfographicRecord, type MergeFilter, type MergedCorpus,
  appendInfographicRecord, trimInfographicArchive, nextEditionOf, mergeRecordsForCycle,
} from './archive';
export {
  SHIFT_MAX_STORIES, AGG_MAX_STORIES, MAX_TOPIC_PANELS,
  factLine, dayLabelOf, pickOutlookLines, fallbackOutlook,
  storiesFromScored, storiesFromArchive, topicPanelsFromStories,
  keyPointsFromStories, catRowsFromCounts, rhythmFromDayTotals, rhythmFromMonthTotals,
  verifiedOfStories, composeShiftSpec, composeAggregateSpec, buildIssueRecord,
  type ComposeMasthead, type ComposeShiftInput, type ComposeAggregateInput, type IssueRecordMeta,
} from './compose';
export { IG_W, IG_PAGE_H, IG_BRAND, catColor, sceneSvg, brandMarkSvg } from './design';
export {
  makeCoverSvg, makeStoriesSvg, makeTopicsSvg, makeDataSvg, makeOutlookSvg, paginateSpecSvg, storyRowHeight,
} from './svg';
export { IG_MAX_PAGES, renderInfographicPages } from './render';
