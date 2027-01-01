// シミュレータの連絡先を、架空の連絡先に入れ替えるだけのアプリ。撮影のときだけ使い、ひとこよみには含めない。
// 最初から入っている見本の連絡先は消す。実機では絶対に動かさないよう、シミュレータ以外ではビルドできなくしている。
import Contacts
import UIKit

#if !targetEnvironment(simulator)
#error("シミュレータ専用")
#endif

struct Person: Decodable {
  let familyName, givenName, phoneticFamilyName, phoneticGivenName, list, phone, email: String
  let year, month, day: Int
  let photo: String?
}

func replaceContacts() throws {
  let store = CNContactStore()
  let people = try JSONDecoder().decode([Person].self, from: Data(contentsOf: Bundle.main.url(forResource: "contacts", withExtension: "json")!))

  let removal = CNSaveRequest()
  try store.enumerateContacts(with: CNContactFetchRequest(keysToFetch: [CNContactIdentifierKey as CNKeyDescriptor])) { contact, _ in
    removal.delete(contact.mutableCopy() as! CNMutableContact)
  }
  for group in try store.groups(matching: nil) { removal.delete(group.mutableCopy() as! CNMutableGroup) }
  try store.execute(removal)

  let addition = CNSaveRequest()
  var contacts: [(Person, CNMutableContact)] = []
  var groups: [String: CNMutableGroup] = [:]
  for person in people {
    let contact = CNMutableContact()
    contact.familyName = person.familyName
    contact.givenName = person.givenName
    contact.phoneticFamilyName = person.phoneticFamilyName
    contact.phoneticGivenName = person.phoneticGivenName
    contact.birthday = DateComponents(calendar: Calendar(identifier: .gregorian), year: person.year, month: person.month, day: person.day)
    contact.phoneNumbers = [CNLabeledValue(label: CNLabelPhoneNumberMobile, value: CNPhoneNumber(stringValue: person.phone))]
    contact.emailAddresses = [CNLabeledValue(label: CNLabelHome, value: person.email as NSString)]
    if let photo = person.photo {
      contact.imageData = try Data(contentsOf: Bundle.main.url(forResource: photo, withExtension: "jpg")!)
    }
    addition.add(contact, toContainerWithIdentifier: nil)
    contacts.append((person, contact))
    if groups[person.list] == nil {
      let group = CNMutableGroup()
      group.name = person.list
      addition.add(group, toContainerWithIdentifier: nil)
      groups[person.list] = group
    }
  }
  try store.execute(addition)

  let membership = CNSaveRequest()
  for (person, contact) in contacts { membership.addMember(contact, to: groups[person.list]!) }
  try store.execute(membership)

  let ids = Dictionary(uniqueKeysWithValues: contacts.map { ("\($0.familyName) \($0.givenName)", $1.identifier) })
  let documents = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
  try FileManager.default.createDirectory(at: documents, withIntermediateDirectories: true)
  try JSONEncoder().encode(ids).write(to: documents.appendingPathComponent("ids.json"))
}

class AppDelegate: UIResponder, UIApplicationDelegate {
  func application(_ application: UIApplication, configurationForConnecting session: UISceneSession,
                   options: UIScene.ConnectionOptions) -> UISceneConfiguration {
    let config = UISceneConfiguration(name: nil, sessionRole: session.role)
    config.delegateClass = SceneDelegate.self
    return config
  }
}

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
  func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options: UIScene.ConnectionOptions) {
    do {
      try replaceContacts()
      print("連絡先を入れ替えました")
      exit(0)
    } catch {
      print("失敗: \(error)")
      exit(1)
    }
  }
}

UIApplicationMain(CommandLine.argc, CommandLine.unsafeArgv, nil, NSStringFromClass(AppDelegate.self))
