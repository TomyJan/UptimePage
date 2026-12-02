import { privacyContent } from './content.ts';
import { usePreferences } from '../preferences/store.ts';

const en = {
  ...privacyContent.en,
  navigation: 'Legal information',
  noticeTitle: 'Cookie & privacy',
  noticeBody: 'We remember your browsing preferences and may use visitor statistics.',
  noticePolicyLead: 'See our ',
  noticePolicyEnd: '.',
  acknowledge: 'Got it',
};

const zh = {
  ...privacyContent['zh-CN'],
  navigation: '法律信息',
  noticeTitle: 'Cookie 与隐私',
  noticeBody: '本站会记住您的浏览偏好，并可能使用访问统计。',
  noticePolicyLead: '详见',
  noticePolicyEnd: '。',
  acknowledge: '知道了',
};

export function usePrivacyCopy() {
  const { locale } = usePreferences();
  return locale === 'zh-CN' ? zh : en;
}
