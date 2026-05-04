namespace container.capture;

entity ContainerEntries {
  key ID              : UUID;
      containerNumber : String;
      entryType       : String;
      imageUrl        : String;
      createdAt       : Timestamp;
}