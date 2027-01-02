// Expo が生成したシミュレータ用プロジェクトにだけ XCTest を追加する。
// ウィジェットと同じ @bacons/xcode を使い、配布用のスキームには触れない。
const { writeFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { XcodeProject, XCBuildConfiguration, XCConfigurationList, XCScheme, createBuildableReference } = require('@bacons/xcode');
const { build } = require('@bacons/xcode/json');

const path = resolve('ios/Hitokoyomi.xcodeproj');
const project = XcodeProject.open(path + '/project.pbxproj');
const root = project.rootObject;
const app = root.getMainAppTarget();
const name = 'HitokoyomiUITests';
const target = root.createNativeTarget({
  name,
  productName: name,
  productType: 'com.apple.product-type.bundle.ui-testing',
  productReference: root.ensureProductGroup().createFile({
    path: name + '.xctest', sourceTree: 'BUILT_PRODUCTS_DIR', explicitFileType: 'wrapper.cfbundle',
  }),
  buildConfigurationList: XCConfigurationList.create(project, {
    defaultConfigurationName: 'Release',
    buildConfigurations: ['Debug', 'Release'].map((configuration) => XCBuildConfiguration.create(project, {
      name: configuration,
      buildSettings: {
        PRODUCT_NAME: name,
        PRODUCT_BUNDLE_IDENTIFIER: 'com.hitokoyomi.uitests',
        TEST_TARGET_NAME: app.props.name,
        GENERATE_INFOPLIST_FILE: 'YES',
        IPHONEOS_DEPLOYMENT_TARGET: '17.0',
        TARGETED_DEVICE_FAMILY: '1',
        SWIFT_VERSION: '5.0',
      },
    })),
  }),
});
target.addDependency(app);
root.props.attributes.TargetAttributes[target.uuid] = { TestTargetID: app.uuid };
const source = root.props.mainGroup.createFile({
  path: '../scripts/screenshots/AccessibilityTests.swift',
  sourceTree: 'SOURCE_ROOT',
  lastKnownFileType: 'sourcecode.swift',
});
target.getSourcesBuildPhase().createFile({ fileRef: source });
target.getFrameworksBuildPhase();
target.getResourcesBuildPhase();
writeFileSync(project.filePath, build(project.toJSON()));

const scheme = XCScheme.createForTarget(app, 'HitokoyomiCI', path);
scheme.props.testAction.buildConfiguration = 'Release';
scheme.addTestTarget(createBuildableReference(target, 'container:Hitokoyomi.xcodeproj'));
project.saveScheme(scheme);
