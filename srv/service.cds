using container.capture as db from '../db/schema';

service ContainerService {
    entity ContainerEntries as projection on db.ContainerEntries;

    action extractContainerNumber(imageData : LargeString) returns LargeString;
}