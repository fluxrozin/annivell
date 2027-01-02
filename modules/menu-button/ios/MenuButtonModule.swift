import ExpoModulesCore

public final class MenuButtonModule: Module {
  public func definition() -> ModuleDefinition {
    Name("MenuButton")

    View(MenuButtonView.self) {
      Events("onSelectOption")

      Prop("symbol") { (view, symbol: String) in
        view.symbol = symbol
      }
      Prop("label") { (view, label: String) in
        view.label = label
      }
      Prop("color") { (view, color: UIColor?) in
        view.color = color
      }
      Prop("trailing") { (view, trailing: Bool?) in
        view.trailing = trailing ?? false
      }
      Prop("sections") { (view, sections: [MenuSection]) in
        view.sections = sections
      }
      OnViewDidUpdateProps { view in
        view.update()
      }
    }
  }
}

struct MenuSection: Record {
  @Field var title: String = ""
  @Field var folded: Bool = false
  @Field var options: [MenuOption] = []
}

struct MenuOption: Record {
  @Field var id: String = ""
  @Field var label: String = ""
  @Field var selected: Bool = false
}
