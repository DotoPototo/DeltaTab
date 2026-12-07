import type { Component } from 'vue';

// Compiled in by unplugin-icons, so nothing is fetched from the Iconify API at runtime.
import FabFigma from '~icons/fa6-brands/figma';
import FabGithub from '~icons/fa6-brands/github';
import FabGitlab from '~icons/fa6-brands/gitlab';
import FabGoogleDrive from '~icons/fa6-brands/google-drive';
import FabHackerNews from '~icons/fa6-brands/hacker-news';
import FabJira from '~icons/fa6-brands/jira';
import FabNpm from '~icons/fa6-brands/npm';
import FabReddit from '~icons/fa6-brands/reddit';
import FabStackOverflow from '~icons/fa6-brands/stack-overflow';
import MsAddRounded from '~icons/material-symbols/add-rounded';
import MsAirRounded from '~icons/material-symbols/air-rounded';
import MsArrowBackIosNewRounded from '~icons/material-symbols/arrow-back-ios-new-rounded';
import MsArrowForwardIosRounded from '~icons/material-symbols/arrow-forward-ios-rounded';
import MsArrowUpwardRounded from '~icons/material-symbols/arrow-upward-rounded';
import MsBedtimeRounded from '~icons/material-symbols/bedtime-rounded';
import MsBookmarkAddOutlineRounded from '~icons/material-symbols/bookmark-add-outline-rounded';
import MsBookmarkOutlineRounded from '~icons/material-symbols/bookmark-outline-rounded';
import MsBugReportOutlineRounded from '~icons/material-symbols/bug-report-outline-rounded';
import MsCalendarMonthOutlineRounded from '~icons/material-symbols/calendar-month-outline-rounded';
import MsCheckCircleOutlineRounded from '~icons/material-symbols/check-circle-outline-rounded';
import MsCheckRounded from '~icons/material-symbols/check-rounded';
import MsChecklistRounded from '~icons/material-symbols/checklist-rounded';
import MsCloseRounded from '~icons/material-symbols/close-rounded';
import MsCloudOffOutlineRounded from '~icons/material-symbols/cloud-off-outline-rounded';
import MsCloudRounded from '~icons/material-symbols/cloud-rounded';
import MsCodeRounded from '~icons/material-symbols/code-rounded';
import MsColorizeRounded from '~icons/material-symbols/colorize-rounded';
import MsDatabaseOutlineRounded from '~icons/material-symbols/database-outline-rounded';
import MsDeleteOutlineRounded from '~icons/material-symbols/delete-outline-rounded';
import MsDescriptionOutlineRounded from '~icons/material-symbols/description-outline-rounded';
import MsDownloadRounded from '~icons/material-symbols/download-rounded';
import MsDragIndicatorRounded from '~icons/material-symbols/drag-indicator-rounded';
import MsEditOutlineRounded from '~icons/material-symbols/edit-outline-rounded';
import MsErrorOutlineRounded from '~icons/material-symbols/error-outline-rounded';
import MsExpandMoreRounded from '~icons/material-symbols/expand-more-rounded';
import MsFoggyRounded from '~icons/material-symbols/foggy-rounded';
import MsHistoryRounded from '~icons/material-symbols/history-rounded';
import MsHourglassEmptyRounded from '~icons/material-symbols/hourglass-empty-rounded';
import MsImageOutlineRounded from '~icons/material-symbols/image-outline-rounded';
import MsInboxOutlineRounded from '~icons/material-symbols/inbox-outline-rounded';
import MsInfoOutlineRounded from '~icons/material-symbols/info-outline-rounded';
import MsKidStarRounded from '~icons/material-symbols/kid-star-rounded';
import MsLinkRounded from '~icons/material-symbols/link-rounded';
import MsLocationOnOutlineRounded from '~icons/material-symbols/location-on-outline-rounded';
import MsLockOpenOutlineRounded from '~icons/material-symbols/lock-open-outline-rounded';
import MsMergeTypeRounded from '~icons/material-symbols/merge-type-rounded';
import MsModeCommentRounded from '~icons/material-symbols/mode-comment-rounded';
import MsMonitorHeartOutlineRounded from '~icons/material-symbols/monitor-heart-outline-rounded';
import MsNotificationsOutlineRounded from '~icons/material-symbols/notifications-outline-rounded';
import MsOpenInNewRounded from '~icons/material-symbols/open-in-new-rounded';
import MsPaletteOutlineRounded from '~icons/material-symbols/palette-outline-rounded';
import MsPartlyCloudyDayOutlineRounded from '~icons/material-symbols/partly-cloudy-day-outline-rounded';
import MsPartlyCloudyDayRounded from '~icons/material-symbols/partly-cloudy-day-rounded';
import MsPartlyCloudyNightRounded from '~icons/material-symbols/partly-cloudy-night-rounded';
import MsPublicRounded from '~icons/material-symbols/public-rounded';
import MsRainyRounded from '~icons/material-symbols/rainy-rounded';
import MsRefreshRounded from '~icons/material-symbols/refresh-rounded';
import MsRocketLaunchOutlineRounded from '~icons/material-symbols/rocket-launch-outline-rounded';
import MsRssFeedRounded from '~icons/material-symbols/rss-feed-rounded';
import MsScheduleOutlineRounded from '~icons/material-symbols/schedule-outline-rounded';
import MsScheduleRounded from '~icons/material-symbols/schedule-rounded';
import MsSettingsOutlineRounded from '~icons/material-symbols/settings-outline-rounded';
import MsSkipNextRounded from '~icons/material-symbols/skip-next-rounded';
import MsSpaceDashboardOutlineRounded from '~icons/material-symbols/space-dashboard-outline-rounded';
import MsStickyNote2OutlineRounded from '~icons/material-symbols/sticky-note-2-outline-rounded';
import MsSunnyRounded from '~icons/material-symbols/sunny-rounded';
import MsSwapHorizRounded from '~icons/material-symbols/swap-horiz-rounded';
import MsThermometerRounded from '~icons/material-symbols/thermometer-rounded';
import MsThunderstormRounded from '~icons/material-symbols/thunderstorm-rounded';
import MsTimerOutlineRounded from '~icons/material-symbols/timer-outline-rounded';
import MsTuneRounded from '~icons/material-symbols/tune-rounded';
import MsUmbrellaRounded from '~icons/material-symbols/umbrella-rounded';
import MsUploadRounded from '~icons/material-symbols/upload-rounded';
import MsWallpaperRounded from '~icons/material-symbols/wallpaper-rounded';
import MsWarningOutlineRounded from '~icons/material-symbols/warning-outline-rounded';
import MsWaterDropRounded from '~icons/material-symbols/water-drop-rounded';
import MsWavingHandOutlineRounded from '~icons/material-symbols/waving-hand-outline-rounded';
import MsWeatherMixRounded from '~icons/material-symbols/weather-mix-rounded';
import MsWeatherSnowyRounded from '~icons/material-symbols/weather-snowy-rounded';

export const ICONS = {
  'fa6-brands:figma': FabFigma,
  'fa6-brands:github': FabGithub,
  'fa6-brands:gitlab': FabGitlab,
  'fa6-brands:google-drive': FabGoogleDrive,
  'fa6-brands:hacker-news': FabHackerNews,
  'fa6-brands:jira': FabJira,
  'fa6-brands:npm': FabNpm,
  'fa6-brands:reddit': FabReddit,
  'fa6-brands:stack-overflow': FabStackOverflow,
  'material-symbols:add-rounded': MsAddRounded,
  'material-symbols:air-rounded': MsAirRounded,
  'material-symbols:arrow-back-ios-new-rounded': MsArrowBackIosNewRounded,
  'material-symbols:arrow-forward-ios-rounded': MsArrowForwardIosRounded,
  'material-symbols:arrow-upward-rounded': MsArrowUpwardRounded,
  'material-symbols:bedtime-rounded': MsBedtimeRounded,
  'material-symbols:bookmark-add-outline-rounded': MsBookmarkAddOutlineRounded,
  'material-symbols:bookmark-outline-rounded': MsBookmarkOutlineRounded,
  'material-symbols:bug-report-outline-rounded': MsBugReportOutlineRounded,
  'material-symbols:calendar-month-outline-rounded': MsCalendarMonthOutlineRounded,
  'material-symbols:check-circle-outline-rounded': MsCheckCircleOutlineRounded,
  'material-symbols:check-rounded': MsCheckRounded,
  'material-symbols:checklist-rounded': MsChecklistRounded,
  'material-symbols:close-rounded': MsCloseRounded,
  'material-symbols:cloud-off-outline-rounded': MsCloudOffOutlineRounded,
  'material-symbols:cloud-rounded': MsCloudRounded,
  'material-symbols:code-rounded': MsCodeRounded,
  'material-symbols:colorize-rounded': MsColorizeRounded,
  'material-symbols:database-outline-rounded': MsDatabaseOutlineRounded,
  'material-symbols:delete-outline-rounded': MsDeleteOutlineRounded,
  'material-symbols:description-outline-rounded': MsDescriptionOutlineRounded,
  'material-symbols:download-rounded': MsDownloadRounded,
  'material-symbols:drag-indicator-rounded': MsDragIndicatorRounded,
  'material-symbols:edit-outline-rounded': MsEditOutlineRounded,
  'material-symbols:error-outline-rounded': MsErrorOutlineRounded,
  'material-symbols:expand-more-rounded': MsExpandMoreRounded,
  'material-symbols:foggy-rounded': MsFoggyRounded,
  'material-symbols:history-rounded': MsHistoryRounded,
  'material-symbols:hourglass-empty-rounded': MsHourglassEmptyRounded,
  'material-symbols:image-outline-rounded': MsImageOutlineRounded,
  'material-symbols:inbox-outline-rounded': MsInboxOutlineRounded,
  'material-symbols:info-outline-rounded': MsInfoOutlineRounded,
  'material-symbols:kid-star-rounded': MsKidStarRounded,
  'material-symbols:link-rounded': MsLinkRounded,
  'material-symbols:location-on-outline-rounded': MsLocationOnOutlineRounded,
  'material-symbols:lock-open-outline-rounded': MsLockOpenOutlineRounded,
  'material-symbols:merge-type-rounded': MsMergeTypeRounded,
  'material-symbols:mode-comment-rounded': MsModeCommentRounded,
  'material-symbols:monitor-heart-outline-rounded': MsMonitorHeartOutlineRounded,
  'material-symbols:notifications-outline-rounded': MsNotificationsOutlineRounded,
  'material-symbols:open-in-new-rounded': MsOpenInNewRounded,
  'material-symbols:palette-outline-rounded': MsPaletteOutlineRounded,
  'material-symbols:partly-cloudy-day-outline-rounded': MsPartlyCloudyDayOutlineRounded,
  'material-symbols:partly-cloudy-day-rounded': MsPartlyCloudyDayRounded,
  'material-symbols:partly-cloudy-night-rounded': MsPartlyCloudyNightRounded,
  'material-symbols:public-rounded': MsPublicRounded,
  'material-symbols:rainy-rounded': MsRainyRounded,
  'material-symbols:refresh-rounded': MsRefreshRounded,
  'material-symbols:rocket-launch-outline-rounded': MsRocketLaunchOutlineRounded,
  'material-symbols:rss-feed-rounded': MsRssFeedRounded,
  'material-symbols:schedule-outline-rounded': MsScheduleOutlineRounded,
  'material-symbols:schedule-rounded': MsScheduleRounded,
  'material-symbols:settings-outline-rounded': MsSettingsOutlineRounded,
  'material-symbols:skip-next-rounded': MsSkipNextRounded,
  'material-symbols:space-dashboard-outline-rounded': MsSpaceDashboardOutlineRounded,
  'material-symbols:sticky-note-2-outline-rounded': MsStickyNote2OutlineRounded,
  'material-symbols:sunny-rounded': MsSunnyRounded,
  'material-symbols:swap-horiz-rounded': MsSwapHorizRounded,
  'material-symbols:thermometer-rounded': MsThermometerRounded,
  'material-symbols:thunderstorm-rounded': MsThunderstormRounded,
  'material-symbols:timer-outline-rounded': MsTimerOutlineRounded,
  'material-symbols:tune-rounded': MsTuneRounded,
  'material-symbols:umbrella-rounded': MsUmbrellaRounded,
  'material-symbols:upload-rounded': MsUploadRounded,
  'material-symbols:wallpaper-rounded': MsWallpaperRounded,
  'material-symbols:warning-outline-rounded': MsWarningOutlineRounded,
  'material-symbols:water-drop-rounded': MsWaterDropRounded,
  'material-symbols:waving-hand-outline-rounded': MsWavingHandOutlineRounded,
  'material-symbols:weather-mix-rounded': MsWeatherMixRounded,
  'material-symbols:weather-snowy-rounded': MsWeatherSnowyRounded,
} satisfies Record<string, Component>;

export type IconName = keyof typeof ICONS;
