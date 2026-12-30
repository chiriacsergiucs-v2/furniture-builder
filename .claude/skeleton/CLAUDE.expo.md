# Expo pack

- Install native libraries with `npx expo install` through the project's package manager; check the SDK's versioned
  docs, not memory.
- Project tokens and design source win over a skill's system palette. Adopt the existing design system; never add a
  second one.
- Every screen that reads server data renders loading, error and empty states; touch targets at least 44 pt; labels and
  roles for screen readers (`kb-mobile-accessibility`).
- Do not run `npx --yes …@latest` or a build or submit service command without asking. Never send a skill's feedback
  report without consent: it carries project details.
- Skills: `expo-native-ui`, `expo-design-system`, `expo-animation`, `react-native-skills` (performance).
